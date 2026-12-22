---
title: Caption images
subtitle: Generate accessible alt text, tags, and a scene description from an image
summary: >-
  Send an image to a vision model on Neon AI Gateway and return accessible alt
  text, searchable tags, and a scene description as structured JSON. Covers
  local files, remote HTTPS URLs, and provider-native Anthropic and Gemini SDKs.
enableTableOfContents: true
updatedOn: '2026-12-22T17:05:18.254Z'
---

Send an image to a vision model on Neon AI Gateway and return accessible alt text, searchable tags, and a scene description.

See [Supported inputs](/docs/ai-gateway/recipes/multimodal-input#supported-inputs) and the [model catalog](https://neon.com/ai-gateway#models) for all vision-capable models.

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

Keep a sample `photo.png` file in the same directory to run the examples below.

## Caption an image

Send the image bytes alongside a prompt and a strict schema to return structured JSON with alt text, tags, and a scene description:

<CodeTabs labels={["AI SDK", "TypeScript (OpenAI SDK)", "Python (OpenAI SDK)", "cURL"]}>

```typescript shouldWrap
import { readFileSync } from 'node:fs';
import { neon } from '@neon/ai-sdk-provider';
import { generateText, Output } from 'ai';
import { z } from 'zod';

const captionSchema = z.object({
  altText: z
    .string()
    .describe(
      'One sentence under 125 characters conveying what the image shows. Do not start with "Image of".',
    ),
  tags: z.array(z.string()).describe('Three to five short lowercase keywords'),
  scene: z
    .string()
    .describe('One sentence describing where the image would appear and what it shows'),
});

const { output } = await generateText({
  model: neon('gpt-6-luna'), // or any vision model in the catalog, e.g. 'gemini-3-8-flash'
  output: Output.object({ schema: captionSchema }),
  instructions: 'You write concise, accessible image metadata.',
  messages: [
    {
      role: 'user',
      content: [
        { type: 'text', text: 'Caption this image.' },
        { type: 'file', data: readFileSync('photo.png'), mediaType: 'image/png' },
      ],
    },
  ],
});

console.log(output);
```

```typescript shouldWrap
import { readFileSync } from 'node:fs';
import OpenAI from 'openai';
import { zodResponseFormat } from 'openai/helpers/zod';
import { z } from 'zod';

const client = new OpenAI({
  apiKey: process.env.NEON_AI_GATEWAY_TOKEN,
  baseURL: `${process.env.NEON_AI_GATEWAY_BASE_URL}/v1`,
});

const captionSchema = z.object({
  altText: z
    .string()
    .describe(
      'One sentence under 125 characters conveying what the image shows. Do not start with "Image of".',
    ),
  tags: z.array(z.string()).describe('Three to five short lowercase keywords'),
  scene: z
    .string()
    .describe('One sentence describing where the image would appear and what it shows'),
});

// Swap this line for a public HTTPS URL to caption a remote image.
const imageUrl = `data:image/png;base64,${readFileSync('photo.png').toString('base64')}`;

const completion = await client.chat.completions.parse({
  model: 'gpt-6-luna', // or any vision model in the catalog, e.g. 'gemini-3-8-flash'
  messages: [
    { role: 'system', content: 'You write concise, accessible image metadata.' },
    {
      role: 'user',
      content: [
        { type: 'text', text: 'Caption this image.' },
        { type: 'image_url', image_url: { url: imageUrl } },
      ],
    },
  ],
  response_format: zodResponseFormat(captionSchema, 'image_caption'),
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
import base64
import os

from openai import OpenAI
from pydantic import BaseModel, Field

client = OpenAI(
    api_key=os.environ['NEON_AI_GATEWAY_TOKEN'],
    base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/v1",
)


class ImageCaption(BaseModel):
    altText: str = Field(
        description='One sentence under 125 characters conveying what the image shows. Do not start with "Image of".'
    )
    tags: list[str] = Field(description='Three to five short lowercase keywords')
    scene: str = Field(
        description='One sentence describing where the image would appear and what it shows'
    )


# Local file as a data URL. For a remote image, set image_url to a public HTTPS URL instead.
with open('photo.png', 'rb') as f:
    image_url = f"data:image/png;base64,{base64.b64encode(f.read()).decode()}"

completion = client.chat.completions.parse(
    model='gpt-6-luna',  # or any vision model in the catalog, e.g. 'gemini-3-8-flash'
    messages=[
        {'role': 'system', 'content': 'You write concise, accessible image metadata.'},
        {
            'role': 'user',
            'content': [
                {'type': 'text', 'text': 'Caption this image.'},
                {'type': 'image_url', 'image_url': {'url': image_url}},
            ],
        },
    ],
    response_format=ImageCaption,
    max_tokens=1200,
)

print(completion.choices[0].message.parsed)
```

```bash shouldWrap
IMAGE_B64=$(base64 < photo.png | tr -d '\n')

curl -X POST "$NEON_AI_GATEWAY_BASE_URL/v1/chat/completions" \
  -H "Authorization: Bearer $NEON_AI_GATEWAY_TOKEN" \
  -H "Content-Type: application/json" \
  -d @- <<EOF
{
  "model": "gpt-6-luna",
  "messages": [
    {
      "role": "system",
      "content": "You write concise, accessible image metadata."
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
      "name": "image_caption",
      "strict": true,
      "schema": {
        "type": "object",
        "properties": {
          "altText": {
            "type": "string",
            "description": "One sentence under 125 characters conveying what the image shows. Do not start with \"Image of\"."
          },
          "tags": {
            "type": "array",
            "items": { "type": "string" },
            "description": "Three to five short lowercase keywords"
          },
          "scene": {
            "type": "string",
            "description": "One sentence describing where the image would appear and what it shows"
          }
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

Each example returns a structured object:

```json
{
  "altText": "Yellow circle and red rectangle above a large blue rectangle on a pale background.",
  "tags": ["shapes", "geometric", "minimal"],
  "scene": "Graphic for a design mockup showing three colored shapes on a clean canvas."
}
```

### Caption a remote image URL

The OpenAI SDK and cURL examples accept a public HTTPS URL directly in `image_url.url`, so you can skip base64 encoding for hosted assets.

## Provider-native SDKs

If your application already uses the Anthropic or Google GenAI SDK, you can send images and request the same structured caption directly on the native endpoints. The Anthropic endpoint serves the models in its [supported list](/docs/ai-gateway/anthropic-messages#supported-models), and the Gemini endpoint serves Google models only.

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

const captionSchema = z.object({
  altText: z
    .string()
    .describe(
      'One sentence under 125 characters conveying what the image shows. Do not start with "Image of".',
    ),
  tags: z.array(z.string()).describe('Three to five short lowercase keywords'),
  scene: z
    .string()
    .describe('One sentence describing where the image would appear and what it shows'),
});

const imageBase64 = readFileSync('photo.png').toString('base64');

const message = await client.messages.parse({
  model: 'claude-sonnet-5-5',
  max_tokens: 1200,
  system: 'You write concise, accessible image metadata.',
  messages: [
    {
      role: 'user',
      content: [
        { type: 'image', source: { type: 'base64', media_type: 'image/png', data: imageBase64 } },
        { type: 'text', text: 'Caption this image.' },
      ],
    },
  ],
  output_config: {
    format: zodOutputFormat(captionSchema),
  },
});

console.log(message.parsed_output);
```

```python shouldWrap
import base64
import os

import anthropic
from pydantic import BaseModel, Field

client = anthropic.Anthropic(
    auth_token=os.environ['NEON_AI_GATEWAY_TOKEN'],
    base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/anthropic",
)


class ImageCaption(BaseModel):
    altText: str = Field(
        description='One sentence under 125 characters conveying what the image shows. Do not start with "Image of".'
    )
    tags: list[str] = Field(description='Three to five short lowercase keywords')
    scene: str = Field(
        description='One sentence describing where the image would appear and what it shows'
    )


with open('photo.png', 'rb') as f:
    image_base64 = base64.b64encode(f.read()).decode()

message = client.messages.parse(
    model='claude-sonnet-5-5',
    max_tokens=1200,
    system='You write concise, accessible image metadata.',
    messages=[
        {
            'role': 'user',
            'content': [
                {
                    'type': 'image',
                    'source': {
                        'type': 'base64',
                        'media_type': 'image/png',
                        'data': image_base64,
                    },
                },
                {'type': 'text', 'text': 'Caption this image.'},
            ],
        }
    ],
    output_format=ImageCaption,
)

print(message.parsed_output)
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

const imageBase64 = readFileSync('photo.png').toString('base64');

const response = await client.models.generateContent({
  model: 'gemini-3-8-flash', // or another Gemini model, e.g. 'gemini-4-carbon'
  contents: [
    {
      role: 'user',
      parts: [
        { inlineData: { mimeType: 'image/png', data: imageBase64 } },
        { text: 'Caption this image.' },
      ],
    },
  ],
  config: {
    systemInstruction: 'You write concise, accessible image metadata.',
    responseMimeType: 'application/json',
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        altText: {
          type: Type.STRING,
          description:
            'One sentence under 125 characters conveying what the image shows. Do not start with "Image of".',
        },
        tags: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: 'Three to five short lowercase keywords',
        },
        scene: {
          type: Type.STRING,
          description: 'One sentence describing where the image would appear and what it shows',
        },
      },
      required: ['altText', 'tags', 'scene'],
    },
  },
});

console.log(JSON.parse(response.text ?? '{}'));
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

with open('photo.png', 'rb') as f:
    image_bytes = f.read()

response = client.models.generate_content(
    model='gemini-3-8-flash',  # or another Gemini model, e.g. 'gemini-4-carbon'
    contents=[
        types.Part.from_bytes(data=image_bytes, mime_type='image/png'),
        'Caption this image.',
    ],
    config=types.GenerateContentConfig(
        system_instruction='You write concise, accessible image metadata.',
        response_mime_type='application/json',
        response_schema=types.Schema(
            type=types.Type.OBJECT,
            properties={
                'altText': types.Schema(
                    type=types.Type.STRING,
                    description='One sentence under 125 characters conveying what the image shows. Do not start with "Image of".',
                ),
                'tags': types.Schema(
                    type=types.Type.ARRAY,
                    items=types.Schema(type=types.Type.STRING),
                    description='Three to five short lowercase keywords',
                ),
                'scene': types.Schema(
                    type=types.Type.STRING,
                    description='One sentence describing where the image would appear and what it shows',
                ),
            },
            required=['altText', 'tags', 'scene'],
        ),
    ),
)

print(json.loads(response.text))
```

</CodeTabs>

## Image size and limits

- **32 MiB request limit:** Base64 adds ~33% to file size. Resize images larger than 24 MiB before encoding to stay within the limit.
- **Reduce token costs:** Downscale high-resolution images before sending them. This lowers vision token usage and latency without compromising caption quality.
- **Use the correct MIME type:** Match the MIME type to your file (e.g., `image/jpeg` for JPEG). Mismatches can cause upstream validation failures.

## Next steps

- [Structured output](/docs/ai-gateway/recipes/structured-output): schema helpers and model support across endpoints
- [Image generation](/docs/ai-gateway/recipes/image-generation): generate images and save them to Neon Object Storage
- [Build an image processing API with Neon Functions, Sharp, and Neon AI Gateway](/guides/image-processing-api-neon-functions): resize and caption uploads in a deployed endpoint

<NeedHelp/>
