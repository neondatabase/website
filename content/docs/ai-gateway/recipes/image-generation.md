---
title: Image generation
subtitle: Generate images with OpenAI and Gemini models on Neon AI Gateway
summary: >-
  Generate images from text prompts on Neon AI Gateway with OpenAI and Gemini
  models. Covers OpenAI's image generation tool on the Responses API, Gemini
  image models, image sizes, pricing, and saving images to Neon Object Storage.
enableTableOfContents: true
updatedOn: '2026-12-27T11:02:39.034Z'
---

You have two ways to generate images on Neon AI Gateway. With OpenAI, a chat model on the [Responses API](/docs/ai-gateway/openai-responses) calls an image generation tool and streams back the image. With Gemini, an image model returns the image directly on the [Gemini](/docs/ai-gateway/gemini) or [chat completions](/docs/ai-gateway/chat-completions) endpoint.

Both sections below generate an image from the same prompt and save it to disk. You can also save generated images to [Neon Object Storage](/docs/storage/objects).

<Admonition type="important">
AI SDK `generateImage()` isn't supported on AI Gateway. Use `streamText` with the OpenAI image generation tool, or `generateText` with a Gemini image model instead.
</Admonition>

## Setup

Install the dependencies for your language and SDK:

<CodeTabs labels={["AI SDK", "TypeScript (OpenAI SDK)", "Python (OpenAI SDK)", "Mastra", "TypeScript (google-genai)", "Python (google-genai)"]}>

```bash
npm install ai@7 @neon/ai-sdk-provider
```

```bash
npm install openai
```

```bash
pip install openai
```

```bash
npm install @mastra/core @neon/ai-sdk-provider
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

## OpenAI image generation

OpenAI image generation runs as a tool. You send a prompt to an OpenAI text model such as `gpt-6-luna` or `gpt-6-sol` on `/openai/v1/responses`, add an `image_generation` tool, and set the tool's `model` to `gpt-image-2`. The text model decides when to call the tool, and the tool returns the image as base64.

`gpt-image-2` is the only image model from OpenAI available on AI Gateway. In `@neon/ai-sdk-provider` 1.3.0 and later, the tool sends it when you leave out `model`.

Requests that generate images must stream. A non-streaming response is limited to 655,360 bytes, and most base64 images are larger, so the request fails with `400` and `The response content length cannot be greater than 655360 bytes long`. In the AI SDK, use `streamText` instead of `generateText`, and drain the text stream before reading the tool results. With the OpenAI SDK, use `client.responses.stream()` or pass `stream: true`.

The AI SDK example uses `neon.tools.imageGeneration()`, which `@neon/ai-sdk-provider` re-exports from the OpenAI provider.

Set the image size on the tool's `size` field. `gpt-image-2` rejects sizes smaller than 1024 pixels and returns `Invalid size '<size>'. Requested resolution is below the current minimum pixel budget.` Use a size like `1024x1024`, or leave `size` out.

<CodeTabs labels={["AI SDK", "TypeScript (OpenAI SDK)", "Python (OpenAI SDK)", "Mastra"]}>

```typescript shouldWrap
import { writeFile } from 'node:fs/promises';
import { streamText } from 'ai';
import { neon } from '@neon/ai-sdk-provider';

const result = streamText({
  model: neon('gpt-6-luna'),
  prompt: 'A red apple on a wooden table.',
  tools: {
    image: neon.tools.imageGeneration({
      model: 'gpt-image-2',
      outputFormat: 'jpeg',
      size: '1024x1024',
    }),
  },
});

// Drain the stream. A buffered response is limited to 655,360 bytes.
for await (const _ of result.textStream) {
}

const images = (await result.toolResults).filter((toolResult) => toolResult.toolName === 'image');
for (const [i, image] of images.entries()) {
  const { result } = image.output as { result: string };
  await writeFile(`image-${i}.jpeg`, Buffer.from(result, 'base64'));
}
console.log(`Wrote ${images.length} image(s).`);
```

```typescript shouldWrap
import { writeFile } from 'node:fs/promises';
import OpenAI from 'openai';

const client = new OpenAI({
  apiKey: process.env.NEON_AI_GATEWAY_TOKEN,
  baseURL: `${process.env.NEON_AI_GATEWAY_BASE_URL}/openai/v1`,
});

const stream = client.responses.stream({
  model: 'gpt-6-luna',
  input: 'A red apple on a wooden table.',
  tools: [{ type: 'image_generation', model: 'gpt-image-2' }],
});

const response = await stream.finalResponse();
const images = response.output.flatMap((item) => {
  if (item.type !== 'image_generation_call' || typeof item.result !== 'string') return [];
  return [item.result];
});

for (const [i, data] of images.entries()) {
  await writeFile(`image-${i}.png`, Buffer.from(data, 'base64'));
}
console.log(`Wrote ${images.length} image(s).`);
```

```python shouldWrap
import base64
import os

from openai import OpenAI

client = OpenAI(
    api_key=os.environ['NEON_AI_GATEWAY_TOKEN'],
    base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/openai/v1",
)

with client.responses.stream(
    model='gpt-6-luna',
    input='A red apple on a wooden table.',
    tools=[{'type': 'image_generation', 'model': 'gpt-image-2'}],
) as stream:
    for _ in stream:
        pass
    response = stream.get_final_response()

images = [
    item.result
    for item in response.output
    if item.type == 'image_generation_call' and getattr(item, 'result', None)
]
for i, data in enumerate(images):
    with open(f'image-{i}.png', 'wb') as f:
        f.write(base64.b64decode(data))
print(f'Wrote {len(images)} image(s).')
```

```typescript shouldWrap
import { writeFile } from 'node:fs/promises';
import { Agent } from '@mastra/core/agent';
import { neon } from '@neon/ai-sdk-provider';

const agent = new Agent({
  id: 'image-generator',
  name: 'image-generator',
  instructions: 'Generate the image the user asks for.',
  model: neon('gpt-6-luna'),
  tools: {
    image: neon.tools.imageGeneration({
      model: 'gpt-image-2',
      outputFormat: 'jpeg',
    }),
  },
});

const { toolResults } = await agent.generate('A red apple on a wooden table.');
const images = toolResults.filter((toolResult) => toolResult.payload.toolName === 'image');
for (const [i, toolResult] of images.entries()) {
  const { result } = toolResult.payload.result as { result: string };
  await writeFile(`image-${i}.jpeg`, Buffer.from(result, 'base64'));
}
console.log(`Wrote ${images.length} image(s).`);
```

</CodeTabs>

## Gemini image generation

`gemini-3-1-flash-image`, `gemini-3-pro-image`, `gemini-nano-banana-2-1`, and `gemini-nano-banana-3` return the image themselves instead of calling a tool. Call them on the [Gemini endpoint](/docs/ai-gateway/gemini) at `/gemini/v1beta/models/<model>:generateContent`, set `responseModalities` to `TEXT` and `IMAGE`, and read the base64 image from the `inlineData` parts.

Set `imageConfig.imageSize` on the Gemini endpoint to choose `512`, `1K`, `2K`, or `4K`. `gemini-nano-banana-2-1` and `gemini-nano-banana-3` don't accept `512` and return `400` for it. `gemini-nano-banana-3` also accepts `8K` and exact sizes such as `1280x720`. The chat completions endpoint always returns a `1K` image, so leave the setting out on that route.

`gemini-3-pro-image` and `gemini-nano-banana-2-1` return draft images while they think. Draft parts are marked `thought: true` and aren't billed, so skip them and keep the final image, as the examples do.

`gemini-nano-banana-3` returns JPEG instead of PNG, so save its images with a `.jpeg` extension.

The same models work on [chat completions](/docs/ai-gateway/chat-completions), where the image comes back as an `image_url` content block with a base64 data URL. The cURL example below uses that route.

For the AI SDK, install `@neon/ai-sdk-provider@^1.6.0` or later. Earlier versions drop the image and return an empty `files` array.

<CodeTabs labels={["AI SDK", "TypeScript (google-genai)", "Python (google-genai)", "cURL"]}>

```typescript shouldWrap
import { writeFile } from 'node:fs/promises';
import { generateText } from 'ai';
import { neon } from '@neon/ai-sdk-provider';

const { files } = await generateText({
  model: neon('gemini-3-1-flash-image'),
  prompt: 'Generate an image of a red apple on a wooden table.',
});

for (const [i, file] of files.entries()) {
  await writeFile(`image-${i}.png`, file.uint8Array);
}
console.log(`Wrote ${files.length} image(s).`);
```

```typescript shouldWrap
import { writeFile } from 'node:fs/promises';
import { GoogleGenAI } from '@google/genai';

const client = new GoogleGenAI({
  apiKey: 'placeholder',
  httpOptions: {
    apiVersion: 'v1beta',
    baseUrl: `${process.env.NEON_AI_GATEWAY_BASE_URL}/gemini`,
    headers: { Authorization: `Bearer ${process.env.NEON_AI_GATEWAY_TOKEN}` },
  },
});

const response = await client.models.generateContent({
  model: 'gemini-3-1-flash-image',
  contents: 'Generate an image of a red apple on a wooden table.',
  config: {
    responseModalities: ['TEXT', 'IMAGE'],
    imageConfig: { imageSize: '1K' },
  },
});

const images = (response.candidates?.[0]?.content?.parts ?? []).flatMap((part) =>
  part.inlineData?.data && !part.thought ? [part.inlineData.data] : [],
);
for (const [i, data] of images.entries()) {
  await writeFile(`image-${i}.png`, Buffer.from(data, 'base64'));
}
console.log(`Wrote ${images.length} image(s).`);
```

```python shouldWrap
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
    model='gemini-3-1-flash-image',
    contents='Generate an image of a red apple on a wooden table.',
    config=types.GenerateContentConfig(
        response_modalities=['TEXT', 'IMAGE'],
        image_config=types.ImageConfig(image_size='1K'),
    ),
)

images = [
    part.inline_data.data
    for part in response.candidates[0].content.parts
    if part.inline_data and not part.thought
]
for i, data in enumerate(images):
    with open(f'image-{i}.png', 'wb') as f:
        f.write(data)
print(f'Wrote {len(images)} image(s).')
```

```bash shouldWrap
set -euo pipefail

curl -sS --fail-with-body "${NEON_AI_GATEWAY_BASE_URL}/v1/chat/completions" \
  -H "Authorization: Bearer ${NEON_AI_GATEWAY_TOKEN}" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "gemini-3-1-flash-image",
    "messages": [{"role": "user", "content": "Generate an image of a red apple on a wooden table."}]
  }' \
  -o response.json

jq -er '.choices[0].message.content[] | select(.type == "image_url") | .image_url.url' response.json \
  | sed 's/^data:image\/[a-z]*;base64,//' \
  | base64 -d > image.png
```

</CodeTabs>

## Save images to Neon Object Storage

Generated images arrive as base64, so write the bytes to a bucket if you need to keep them. [Neon Object Storage](/docs/storage/objects) is S3-compatible and branches with your database. Use any S3 SDK, or the Files SDK's `neon` adapter to write to a bucket in your branch.

Create a bucket for your branch by running:

```bash
neon buckets create my-bucket
```

Install the S3 client or Files SDK:

<CodeTabs labels={["S3 Client", "Files SDK"]}>

```bash
npm install @aws-sdk/client-s3
```

```bash
npm install files-sdk @aws-sdk/client-s3 @aws-sdk/lib-storage @aws-sdk/s3-request-presigner @aws-sdk/s3-presigned-post
```

</CodeTabs>

Then set these environment variables. Follow the [Object Storage quickstart](/docs/storage/get-started) to get them. It creates a storage credential, configures your branch endpoint, and pulls all four into your env file for you.

```bash
AWS_ENDPOINT_URL_S3=https://br-winter-pond-aptw82ef.storage.c-2.us-east-2.aws.neon.tech
AWS_ACCESS_KEY_ID=nak_live_...
AWS_SECRET_ACCESS_KEY=nsk_live_...
AWS_REGION=us-east-2
```

If you already have a bucket and only need the keys, see [Object storage authentication](/docs/storage/authentication) for how to create a credential and map it to these variables.

The Files SDK's `neon` adapter reads these variables on its own. The S3 client example passes them explicitly.

<CodeTabs labels={["S3 Client", "Files SDK"]}>

```typescript shouldWrap
import { readFile, writeFile } from 'node:fs/promises';
import { GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';

const client = new S3Client({
  region: process.env.AWS_REGION,
  endpoint: process.env.AWS_ENDPOINT_URL_S3,
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID!,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY!,
  },
  forcePathStyle: true,
  requestChecksumCalculation: 'WHEN_REQUIRED',
});

const imageBytes = await readFile('image-0.png');

await client.send(new PutObjectCommand({
  Bucket: 'my-bucket',
  Key: 'generated/apple.png',
  Body: imageBytes,
  ContentType: 'image/png',
}));

const object = await client.send(new GetObjectCommand({
  Bucket: 'my-bucket',
  Key: 'generated/apple.png',
}));
await writeFile('apple.png', await object.Body!.transformToByteArray());
```

```typescript shouldWrap
import { readFile } from 'node:fs/promises';
import { Files } from 'files-sdk';
import { neon } from 'files-sdk/neon';

const files = new Files({ adapter: neon({ bucket: 'my-bucket' }) });
const imageBytes = await readFile('image-0.png');

await files.upload('generated/apple.png', imageBytes, { contentType: 'image/png' });

const download = await files.download('generated/apple.png');
console.log('Stored', (await download.arrayBuffer()).byteLength, 'bytes');
```

</CodeTabs>

## Models, sizes, and pricing

The [model catalog](https://neon.com/ai-gateway#models) lists per-model rates. [Image output pricing](/docs/ai-gateway/models#image-output-pricing) covers the Gemini image models: `gemini-3-1-flash-image`, `gemini-3-pro-image`, `gemini-nano-banana-2-1`, and `gemini-nano-banana-3` bill each image as image output tokens, and the cost depends on `imageConfig.imageSize`.

At the default `1K` size, an image from `gemini-3-1-flash-image` costs about $0.067, one from `gemini-3-pro-image` about $0.134, and one from `gemini-nano-banana-2-1` or `gemini-nano-banana-3` about $0.034. Requests that don't set `imageConfig.imageSize`, including every chat completions request, generate a `1K` image.

## Next steps

- [Caption images](/docs/ai-gateway/recipes/caption): generate alt text, tags, and scene descriptions for generated images
- [Per-user cost and rate limits](/docs/ai-gateway/recipes/per-user-cost-rate-limits): enforce per-user spend caps for image-generation endpoints
- [Model fallback on 429 and 503](/docs/ai-gateway/recipes/model-fallback): handle rate limits and transient failures across providers

<NeedHelp/>
