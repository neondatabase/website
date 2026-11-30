---
title: Caption images
subtitle: Generate alt text, tags, and a scene description from an image
summary: >-
  Send an image to a vision model on Neon AI Gateway and get accessible alt
  text, tags, and a scene description back as structured JSON. Works with a
  local file as a base64 data URL or a remote HTTPS image, through the
  OpenAI-compatible endpoint or the Anthropic and Gemini SDKs.
enableTableOfContents: true
updatedOn: '2026-11-30T08:59:09.307Z'
---

Vision models on the gateway read images as well as text. Send a PNG or JPEG and ask for alt text, a few tags, and a one-line scene description. The same request works for an upload flow, a design review, or a moderation queue.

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
| AI SDK        | `npm install ai@7 @neon/ai-sdk-provider zod dotenv`        |
| OpenAI SDK    | `npm install openai dotenv`                                |
| Python        | `pip install openai python-dotenv`                         |
| Anthropic SDK | `npm install @anthropic-ai/sdk` or `pip install anthropic` |
| google-genai  | `npm install @google/genai` or `pip install google-genai`  |

## Recommended models

| Model               | Notes                                                                                         |
| ------------------- | --------------------------------------------------------------------------------------------- |
| `gpt-5-mini`        | The examples use this model. Low cost per token for captioning at upload time.                |
| `gemini-3-flash`    | Fast, and available through the [Gemini endpoint](/docs/ai-gateway/gemini) with `inlineData`. |
| `claude-sonnet-4-6` | Claude vision through the [Anthropic Messages API](/docs/ai-gateway/anthropic-messages).      |

## Caption an image

Read the file, encode it as base64, and put the result in a `data:` URL. The model gets a text part that says what you want and an image part next to it. The schema returns `altText`, `tags`, and `scene` as separate fields, so the alt text can go straight into an `alt` attribute.

<CodeTabs labels={["AI SDK", "TypeScript (OpenAI SDK)", "Python (OpenAI SDK)", "cURL"]}>

```typescript shouldWrap
import 'dotenv/config';
import { readFileSync } from 'node:fs';
import { neon } from '@neon/ai-sdk-provider';
import { generateText, Output } from 'ai';
import { z } from 'zod';

// Local file as a base64 data URL. See "Use a remote image URL" for HTTPS images.
const imageUrl = `data:image/png;base64,${readFileSync('test-image.png').toString('base64')}`;

const { output } = await generateText({
  model: neon('gpt-5-mini'),
  output: Output.object({
    schema: z.object({
      altText: z.string(),
      tags: z.array(z.string()),
      scene: z.string(),
    }),
  }),
  system: `You write accessible image descriptions.
altText: one sentence under 125 characters that conveys the same information as the image. Don't start with "Image of".
tags: three to five short lowercase keywords.
scene: one sentence describing where the image would appear and what it shows.`,
  messages: [
    {
      role: 'user',
      content: [
        { type: 'text', text: 'Caption this image.' },
        { type: 'image', image: new URL(imageUrl) },
      ],
    },
  ],
});

console.log(output.altText);
console.log(output.tags);
console.log(output.scene);
```

```typescript shouldWrap
import 'dotenv/config';
import { readFileSync } from 'node:fs';
import OpenAI from 'openai';

const client = new OpenAI({
  apiKey: process.env.NEON_AI_GATEWAY_TOKEN,
  baseURL: `${process.env.NEON_AI_GATEWAY_BASE_URL}/v1`,
});

// Swap this line for a public HTTPS URL to caption a remote image.
const imageUrl = `data:image/png;base64,${readFileSync('test-image.png').toString('base64')}`;

const response = await client.chat.completions.create({
  model: 'gpt-5-mini',
  messages: [
    {
      role: 'system',
      content: `You write accessible image descriptions.
altText: one sentence under 125 characters that conveys the same information as the image. Don't start with "Image of".
tags: three to five short lowercase keywords.
scene: one sentence describing where the image would appear and what it shows.`,
    },
    {
      role: 'user',
      content: [
        { type: 'text', text: 'Caption this image.' },
        { type: 'image_url', image_url: { url: imageUrl } },
      ],
    },
  ],
  response_format: {
    type: 'json_schema',
    json_schema: {
      name: 'caption',
      strict: true,
      schema: {
        type: 'object',
        properties: {
          altText: { type: 'string' },
          tags: { type: 'array', items: { type: 'string' } },
          scene: { type: 'string' },
        },
        required: ['altText', 'tags', 'scene'],
        additionalProperties: false,
      },
    },
  },
  max_tokens: 1200,
});

const caption = JSON.parse(response.choices[0].message.content ?? '{}');

console.log(caption.altText);
console.log(caption.tags);
console.log(caption.scene);
```

```python shouldWrap
import base64
import json
import os

from dotenv import load_dotenv
from openai import OpenAI

load_dotenv()

client = OpenAI(
    api_key=os.environ["NEON_AI_GATEWAY_TOKEN"],
    base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/v1",
)

# Local file as a data URL. For a remote image, set image_url to the HTTPS URL instead.
with open("test-image.png", "rb") as f:
    image_url = f"data:image/png;base64,{base64.b64encode(f.read()).decode()}"

response = client.chat.completions.create(
    model="gpt-5-mini",
    messages=[
        {
            "role": "system",
            "content": """You write accessible image descriptions.
altText: one sentence under 125 characters that conveys the same information as the image. Don't start with "Image of".
tags: three to five short lowercase keywords.
scene: one sentence describing where the image would appear and what it shows.""",
        },
        {
            "role": "user",
            "content": [
                {"type": "text", "text": "Caption this image."},
                {"type": "image_url", "image_url": {"url": image_url}},
            ],
        },
    ],
    response_format={
        "type": "json_schema",
        "json_schema": {
            "name": "caption",
            "strict": True,
            "schema": {
                "type": "object",
                "properties": {
                    "altText": {"type": "string"},
                    "tags": {"type": "array", "items": {"type": "string"}},
                    "scene": {"type": "string"},
                },
                "required": ["altText", "tags", "scene"],
                "additionalProperties": False,
            },
        },
    },
    max_tokens=1200,
)

caption = json.loads(response.choices[0].message.content or "{}")

print(caption["altText"])
print(caption["tags"])
print(caption["scene"])
```

```bash shouldWrap
IMAGE_B64=$(base64 < test-image.png | tr -d '\n')

curl -X POST "$NEON_AI_GATEWAY_BASE_URL/v1/chat/completions" \
  -H "Authorization: Bearer $NEON_AI_GATEWAY_TOKEN" \
  -H "Content-Type: application/json" \
  -d @- <<EOF
{
  "model": "gpt-5-mini",
  "messages": [
    {
      "role": "system",
      "content": "You write accessible image descriptions. altText: one sentence under 125 characters that conveys the same information as the image. tags: three to five short lowercase keywords. scene: one sentence describing where the image would appear and what it shows."
    },
    {
      "role": "user",
      "content": [
        { "type": "text", "text": "Caption this image." },
        { "type": "image_url", "image_url": { "url": "data:image/png;base64,$IMAGE_B64" } }
      ]
    }
  ],
  "response_format": {
    "type": "json_schema",
    "json_schema": {
      "name": "caption",
      "strict": true,
      "schema": {
        "type": "object",
        "properties": {
          "altText": { "type": "string" },
          "tags": { "type": "array", "items": { "type": "string" } },
          "scene": { "type": "string" }
        },
        "required": ["altText", "tags", "scene"],
        "additionalProperties": false
      }
    }
  },
  "max_tokens": 1200
}
EOF
```

</CodeTabs>

A response looks like this:

```json
{
  "altText": "Yellow circle and red rectangle above a large blue rectangle on a pale background.",
  "tags": ["shapes", "geometric", "minimal"],
  "scene": "Graphic for a design mockup showing three colored shapes and a caption."
}
```

Keep alt text to one sentence under about 125 characters so it reads well in a screen reader. A JSON schema can't enforce a length, so check the value in code and trim it or ask again when it runs long.

### Use a remote image URL

The `image_url` part accepts an HTTPS URL, so the OpenAI SDK and cURL can skip the download. In the cURL example, replace the `data:` URL with `https://example.com/photo.jpg`.

With `@neon/ai-sdk-provider`, download the image first. The provider sends a remote URL as a file part to the Responses endpoint, and the gateway rejects PNG and JPEG files sent that way.

```typescript
const photo = await fetch('https://example.com/photo.jpg');
const imageUrl = `data:image/jpeg;base64,${Buffer.from(
  await photo.arrayBuffer()
).toString('base64')}`;
```

Pass `imageUrl` to the image part as in the example above.

## Provider-native SDKs

The Anthropic Messages and Gemini endpoints accept images in their own format. Use them when you already have code on those SDKs. These examples print plain alt text; use the chat completions examples above when you need structured JSON.

<CodeTabs labels={["TypeScript (Anthropic SDK)", "Python (Anthropic SDK)", "TypeScript (google-genai)", "Python (google-genai)"]}>

```typescript shouldWrap
import 'dotenv/config';
import { readFileSync } from 'node:fs';
import Anthropic from '@anthropic-ai/sdk';

const client = new Anthropic({
  authToken: process.env.NEON_AI_GATEWAY_TOKEN,
  baseURL: `${process.env.NEON_AI_GATEWAY_BASE_URL}/anthropic`,
});

const imageBase64 = readFileSync('test-image.png').toString('base64');

const message = await client.messages.create({
  model: 'claude-sonnet-4-6',
  max_tokens: 512,
  messages: [
    {
      role: 'user',
      content: [
        { type: 'image', source: { type: 'base64', media_type: 'image/png', data: imageBase64 } },
        {
          type: 'text',
          text: 'Write alt text for this image in one sentence under 125 characters.',
        },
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

with open("test-image.png", "rb") as f:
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
                {
                    "type": "text",
                    "text": "Write alt text for this image in one sentence under 125 characters.",
                },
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

const imageBase64 = readFileSync('test-image.png').toString('base64');

const response = await ai.models.generateContent({
  model: 'gemini-3-flash',
  contents: [
    {
      role: 'user',
      parts: [
        { inlineData: { mimeType: 'image/png', data: imageBase64 } },
        { text: 'Write alt text for this image in one sentence under 125 characters.' },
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

with open("test-image.png", "rb") as f:
    image_bytes = f.read()

response = client.models.generate_content(
    model="gemini-3-flash",
    contents=[
        types.Part.from_bytes(data=image_bytes, mime_type="image/png"),
        "Write alt text for this image in one sentence under 125 characters.",
    ],
)

print(response.text)
```

</CodeTabs>

## Limits and image size

- Request bodies are capped at 32 MiB before and after decompression. Base64 adds about a third to the file size, so a large photo can reach the limit before the file does.
- Image tokens depend on resolution, so resizing a large photo before you send it lowers the cost of the request.
- The Anthropic SDK takes base64 in a `source` block, and `google-genai` takes bytes with a MIME type. Keep the MIME type in step with the file: a JPEG sent as `image/png` can fail before the model sees it.
- For multi-image requests, PDFs, and video, see [Multimodal input](/docs/ai-gateway/recipes/multimodal-input). To resize and caption uploads in a deployed endpoint, see [Build an image processing API with Neon Functions](/guides/image-processing-api-neon-functions).

## Next steps

- [AI Gateway recipes](/docs/ai-gateway/recipes): every recipe on one page
- [Multimodal input](/docs/ai-gateway/recipes/multimodal-input): images, PDFs, and audio in one request
- [Anthropic Messages API](/docs/ai-gateway/anthropic-messages): the endpoint reference for the Claude examples
- [Gemini API](/docs/ai-gateway/gemini): the endpoint reference for the google-genai examples

<NeedHelp/>
