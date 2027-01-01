---
title: Audio transcription
subtitle: Transcribe audio into structured JSON with Gemini on Neon AI Gateway
summary: >-
  Send an audio file to a Gemini model on Neon AI Gateway and return a
  structured transcript with language, summary, full text, and time-stamped
  speaker segments. Covers supported formats, TypeScript, Python, and cURL.
enableTableOfContents: true
updatedOn: '2026-12-06T06:04:24.839Z'
---

Send an audio file to a Gemini model on Neon AI Gateway and return a structured transcript with the detected language, a short summary, the full text, and time-stamped speaker segments.

Audio input works on Gemini models through two endpoints: send `inlineData` to the [Gemini endpoint](/docs/ai-gateway/gemini) with the `google-genai` SDK or cURL, or send an `audio_url` part to [Chat Completions](/docs/ai-gateway/chat-completions).

<Admonition type="note">
OpenAI's `/v1/audio/transcriptions` and `/v1/audio/speech` routes aren't exposed on Neon AI Gateway, and Chat Completions rejects OpenAI's `input_audio` parts.
</Admonition>

## Setup

Install the dependencies for your language and SDK:

<CodeTabs labels={["TypeScript (google-genai)", "Python (google-genai)"]}>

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

Keep a sample `sample.wav` file in the same directory to run the examples below.

## Transcribe audio

Send the audio bytes as an `inlineData` part alongside `responseMimeType` and `responseSchema` to return a structured JSON transcript:

<CodeTabs labels={["TypeScript (google-genai)", "Python (google-genai)", "cURL"]}>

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

const audioBase64 = readFileSync('sample.wav').toString('base64');

const response = await client.models.generateContent({
  model: 'gemini-3-8-flash', // or another Gemini model
  contents: [
    {
      role: 'user',
      parts: [
        { inlineData: { mimeType: 'audio/wav', data: audioBase64 } },
        { text: 'Transcribe this recording.' },
      ],
    },
  ],
  config: {
    systemInstruction:
      'Transcribe the audio accurately. Return the ISO 639-1 language code, a one-sentence summary, the full transcript, and time-stamped segments with speaker labels.',
    responseMimeType: 'application/json',
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        language: {
          type: Type.STRING,
          description: 'ISO 639-1 language code, such as en or es',
        },
        summary: {
          type: Type.STRING,
          description: 'One-sentence summary of the recording',
        },
        fullText: {
          type: Type.STRING,
          description: 'Complete verbatim transcript',
        },
        segments: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              speaker: {
                type: Type.STRING,
                description: 'Speaker label, such as Speaker 1',
              },
              start: {
                type: Type.NUMBER,
                description: 'Segment start time in seconds',
              },
              end: {
                type: Type.NUMBER,
                description: 'Segment end time in seconds',
              },
              text: {
                type: Type.STRING,
                description: 'Spoken text for this segment',
              },
            },
            required: ['speaker', 'start', 'end', 'text'],
          },
        },
      },
      required: ['language', 'summary', 'fullText', 'segments'],
    },
  },
});

console.log(JSON.stringify(JSON.parse(response.text ?? '{}'), null, 2));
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

with open('sample.wav', 'rb') as f:
    audio_bytes = f.read()

response = client.models.generate_content(
    model='gemini-3-8-flash',  # or another Gemini model
    contents=[
        types.Part.from_bytes(data=audio_bytes, mime_type='audio/wav'),
        'Transcribe this recording.',
    ],
    config=types.GenerateContentConfig(
        system_instruction='Transcribe the audio accurately. Return the ISO 639-1 language code, a one-sentence summary, the full transcript, and time-stamped segments with speaker labels.',
        response_mime_type='application/json',
        response_schema=types.Schema(
            type=types.Type.OBJECT,
            properties={
                'language': types.Schema(
                    type=types.Type.STRING,
                    description='ISO 639-1 language code, such as en or es',
                ),
                'summary': types.Schema(
                    type=types.Type.STRING,
                    description='One-sentence summary of the recording',
                ),
                'fullText': types.Schema(
                    type=types.Type.STRING,
                    description='Complete verbatim transcript',
                ),
                'segments': types.Schema(
                    type=types.Type.ARRAY,
                    items=types.Schema(
                        type=types.Type.OBJECT,
                        properties={
                            'speaker': types.Schema(
                                type=types.Type.STRING,
                                description='Speaker label, such as Speaker 1',
                            ),
                            'start': types.Schema(
                                type=types.Type.NUMBER,
                                description='Segment start time in seconds',
                            ),
                            'end': types.Schema(
                                type=types.Type.NUMBER,
                                description='Segment end time in seconds',
                            ),
                            'text': types.Schema(
                                type=types.Type.STRING,
                                description='Spoken text for this segment',
                            ),
                        },
                        required=['speaker', 'start', 'end', 'text'],
                    ),
                ),
            },
            required=['language', 'summary', 'fullText', 'segments'],
        ),
    ),
)

print(json.dumps(json.loads(response.text), indent=2))
```

```bash shouldWrap
AUDIO_B64=$(base64 < sample.wav | tr -d '\n')

curl -fS -X POST "$NEON_AI_GATEWAY_BASE_URL/gemini/v1beta/models/gemini-3-8-flash:generateContent" \
  -H "Authorization: Bearer $NEON_AI_GATEWAY_TOKEN" \
  -H "Content-Type: application/json" \
  -d @- <<EOF | jq -r '[.candidates[0].content.parts[] | select(.text and (.thought | not)) | .text] | join("") | fromjson'
{
  "systemInstruction": {
    "parts": [
      {
        "text": "Transcribe the audio accurately. Return the ISO 639-1 language code, a one-sentence summary, the full transcript, and time-stamped segments with speaker labels."
      }
    ]
  },
  "contents": [
    {
      "role": "user",
      "parts": [
        { "inlineData": { "mimeType": "audio/wav", "data": "$AUDIO_B64" } },
        { "text": "Transcribe this recording." }
      ]
    }
  ],
  "generationConfig": {
    "responseMimeType": "application/json",
    "responseSchema": {
      "type": "OBJECT",
      "properties": {
        "language": {
          "type": "STRING",
          "description": "ISO 639-1 language code, such as en or es"
        },
        "summary": {
          "type": "STRING",
          "description": "One-sentence summary of the recording"
        },
        "fullText": {
          "type": "STRING",
          "description": "Complete verbatim transcript"
        },
        "segments": {
          "type": "ARRAY",
          "items": {
            "type": "OBJECT",
            "properties": {
              "speaker": {
                "type": "STRING",
                "description": "Speaker label, such as Speaker 1"
              },
              "start": {
                "type": "NUMBER",
                "description": "Segment start time in seconds"
              },
              "end": {
                "type": "NUMBER",
                "description": "Segment end time in seconds"
              },
              "text": {
                "type": "STRING",
                "description": "Spoken text for this segment"
              }
            },
            "required": ["speaker", "start", "end", "text"]
          }
        }
      },
      "required": ["language", "summary", "fullText", "segments"]
    }
  }
}
EOF
```

</CodeTabs>

Each example returns a structured transcript:

```json
{
  "language": "en",
  "summary": "Alex Lopez confirmed invoice 1042 for $177.53 and asked for the shipping date.",
  "fullText": "Hi Dana, this is Alex Lopez calling about invoice 1042 for $177.53. Could you confirm when the order ships?",
  "segments": [
    {
      "speaker": "Speaker 1",
      "start": 0,
      "end": 7.5,
      "text": "Hi Dana, this is Alex Lopez calling about invoice 1042 for $177.53. Could you confirm when the order ships?"
    }
  ]
}
```

If you only need plain text, omit `responseMimeType` and `responseSchema` and read `response.text` directly. See [Audio](/docs/ai-gateway/recipes/multimodal-input#audio) for a minimal plain-text example.

<Admonition type="note" title="Speaker labels and timestamps are estimates">
Speaker labels and timestamps are generated by the model and may not be accurate. Gemini does not currently support speaker diarization, so speakers may be misidentified or multiple speakers may be merged into a single segment. For more reliable speaker separation, consider using a dedicated speech-to-text service with diarization support.
</Admonition>

## Transcribe over Chat Completions

Chat Completions accepts audio through an `audio_url` part with a base64 `data:` URL or a public HTTPS URL on a Gemini model. Because `audio_url` isn't part of the OpenAI SDK's built-in content part types, these examples call `/v1/chat/completions` directly:

<CodeTabs labels={["TypeScript (fetch)", "cURL"]}>

```typescript shouldWrap
import { readFileSync } from 'node:fs';

const audioBase64 = readFileSync('sample.wav').toString('base64');

const response = await fetch(`${process.env.NEON_AI_GATEWAY_BASE_URL}/v1/chat/completions`, {
  method: 'POST',
  headers: {
    Authorization: `Bearer ${process.env.NEON_AI_GATEWAY_TOKEN}`,
    'Content-Type': 'application/json',
  },
  body: JSON.stringify({
    model: 'gemini-3-8-flash',
    messages: [
      {
        role: 'user',
        content: [
          { type: 'text', text: 'Transcribe this recording.' },
          {
            type: 'audio_url',
            audio_url: { url: `data:audio/wav;base64,${audioBase64}` },
          },
        ],
      },
    ],
  }),
});

if (!response.ok) {
  throw new Error(`Request failed: ${response.status} ${await response.text()}`);
}

const data = (await response.json()) as {
  choices: Array<{
    message: { content: string | Array<{ type: string; text?: string }> | null };
  }>;
};
const content = data.choices[0]?.message?.content;
const transcript =
  typeof content === 'string'
    ? content
    : Array.isArray(content)
      ? content
          .filter((block) => block.type === 'text' && typeof block.text === 'string')
          .map((block) => block.text)
          .join('')
      : '';
console.log(transcript);
```

```bash shouldWrap
AUDIO_B64=$(base64 < sample.wav | tr -d '\n')

curl -fS -X POST "$NEON_AI_GATEWAY_BASE_URL/v1/chat/completions" \
  -H "Authorization: Bearer $NEON_AI_GATEWAY_TOKEN" \
  -H "Content-Type: application/json" \
  -d @- <<EOF | jq -r '.choices[0].message.content | if type == "array" then [.[] | select(.type == "text") | .text] | join("") else . end'
{
  "model": "gemini-3-8-flash",
  "messages": [
    {
      "role": "user",
      "content": [
        { "type": "text", "text": "Transcribe this recording." },
        {
          "type": "audio_url",
          "audio_url": { "url": "data:audio/wav;base64,$AUDIO_B64" }
        }
      ]
    }
  ]
}
EOF
```

</CodeTabs>

The examples above return the transcript as a plain text string. To get structured JSON, add a `response_format` with a JSON schema (see [Structured output](/docs/ai-gateway/recipes/structured-output)), or use the Gemini endpoint examples above.

## Supported models and formats

Audio input works on Gemini text models such as `gemini-3-8-flash`, `gemini-3-7-flash`, `gemini-3-flash`, `gemini-4-argon`, and `gemini-4-carbon` (note that Gemini image models don't accept audio). Check `modalities.input` for `"audio"` in [`neon.com/models.json`](https://neon.com/models.json) for the current list. The same models accept `inlineData` on the [Gemini endpoint](/docs/ai-gateway/gemini) and `audio_url` on [Chat Completions](/docs/ai-gateway/chat-completions).

## Limits

- **32 MiB request limit:** The gateway caps every request body at 32 MiB before and after decompression. Chat Completions returns `413` for larger payloads. The Gemini endpoint returns an upstream error instead. Base64 encoding adds ~33% to file size, so keep raw audio files under 24 MiB or chunk longer recordings first.
- **Long recordings:** Split long audio into chunks, transcribe each chunk, and shift each chunk's `start` and `end` values by the chunk offset so the merged timeline stays in order.
- **Empty responses:** If a transcript comes back empty, verify that the MIME type matches the audio file and that the encoded request fits within the 32 MiB limit.

## Next steps

- [Summarize text](/docs/ai-gateway/recipes/summarize): turn long transcripts into summaries, key points, and action items
- [Translate text](/docs/ai-gateway/recipes/translate): translate transcripts into another language while preserving domain terms
- [Model fallback on 429 and 503](/docs/ai-gateway/recipes/model-fallback): retry rate-limited or transient failures across chunked transcription jobs

<NeedHelp/>
