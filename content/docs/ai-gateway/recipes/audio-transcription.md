---
title: Audio transcription
subtitle: Transcribe audio with Gemini and search transcripts in Postgres
summary: >-
  Neon AI Gateway has no Whisper transcription route and no text-to-speech
  route. Send audio to a Gemini model on the Gemini endpoint, get structured
  JSON back, and store and search the transcript in Neon Postgres.
enableTableOfContents: true
updatedOn: '2026-11-30T07:55:33.158Z'
---

Neon AI Gateway doesn't expose OpenAI's `/v1/audio/transcriptions` endpoint or its `/v1/audio/speech` endpoint. A request to either path returns `404 page not found`, and no model in the catalog lists audio as an output modality, so text-to-speech isn't available.

For speech-to-text, send the audio to one of the 10 Gemini models on the Gemini endpoint. The model can return plain text or structured JSON. This page transcribes a recording into a JSON object, stores it in a Neon Postgres table with a generated `tsvector` column, and searches it with `websearch_to_tsquery`.

<Callout title="Use the Gemini endpoint for audio">
The OpenAI-compatible `/v1/chat/completions` endpoint rejects the `input_audio` part with `400 Invalid message format`. Send audio as `inlineData` on `/gemini/v1beta/models/<model>:generateContent`.
</Callout>

This page uses the google-genai SDK and cURL for the audio calls. `@neon/ai-sdk-provider` 1.6.0 sends audio as `input_audio` to `/v1/chat/completions`, so there is no AI SDK tab for audio.

## Supported models and formats

These Gemini models accept audio input:

- `gemini-3-flash`, `gemini-3-1-flash-lite`, `gemini-3-1-pro`, `gemini-3-5-flash`, `gemini-3-5-flash-lite`
- `gemini-3-6-flash`, `gemini-3-7-flash`, `gemini-3-8-flash`, `gemini-4-argon`, `gemini-4-carbon`

All 10 support structured output, so you can ask for JSON with `responseMimeType` and `responseSchema`. The examples use `gemini-3-flash`.

Gemini accepts these audio formats:

| MIME type    | File format |
| ------------ | ----------- |
| `audio/wav`  | WAV         |
| `audio/mp3`  | MP3         |
| `audio/mpeg` | MP3         |
| `audio/aiff` | AIFF        |
| `audio/aac`  | AAC         |
| `audio/mp4`  | M4A         |
| `audio/ogg`  | Ogg Vorbis  |
| `audio/flac` | FLAC        |

Match the MIME type to the file. The model can still decode some mismatched labels, but a correct type avoids relying on detection. For other formats, convert the file to one of these types first.

## Setup

Then set these environment variables. See [Get started](/docs/ai-gateway/get-started) for how to obtain the gateway values, and the [connection string docs](/docs/connect/connect-from-any-app) for `DATABASE_URL`.

```bash
NEON_AI_GATEWAY_TOKEN=nt_live_...
NEON_AI_GATEWAY_BASE_URL=https://br-winter-pond-aptw82ef-api.ai.c-2.us-east-2.aws.neon.tech
DATABASE_URL=postgresql://alex:AbC123dEf@ep-cool-darkness-123456.us-east-2.aws.neon.tech/dbname?sslmode=require&channel_binding=require
```

Install the SDKs for the examples you plan to run:

```bash
npm install @google/genai pg dotenv
npm install -D @types/pg
```

```bash
pip install google-genai "psycopg[binary]" python-dotenv
```

The cURL examples need `curl`, `base64`, and `jq`.

## Create the transcripts table

The table stores the transcript as text plus the segments as JSON. A generated `tsvector` column combines the title, summary, and full text, weighted so a title match ranks above a body match. A GIN index makes the search query fast.

```sql
CREATE TABLE IF NOT EXISTS transcripts (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  title text NOT NULL,
  language text,
  summary text,
  full_text text NOT NULL,
  segments jsonb NOT NULL DEFAULT '[]'::jsonb,
  audio_url text,
  created_at timestamptz NOT NULL DEFAULT now(),
  search_vector tsvector GENERATED ALWAYS AS (
    setweight(to_tsvector('english', coalesce(title, '')), 'A') ||
    setweight(to_tsvector('english', coalesce(summary, '')), 'B') ||
    setweight(to_tsvector('english', coalesce(full_text, '')), 'C')
  ) STORED
);

CREATE INDEX IF NOT EXISTS transcripts_search_idx
  ON transcripts USING GIN (search_vector);
```

Run it in the Neon SQL Editor, or save it as `schema.sql` and run `psql "$DATABASE_URL" -f schema.sql`.

The generated column uses the `english` text search configuration. Change it to another configuration, such as `simple`, `spanish`, or `german`, to match the language you transcribe. The two-argument `to_tsvector` form is immutable, which is what lets Postgres store the result in a generated column.

## Transcribe to structured JSON

Ask the model for a schema instead of parsing prose. The response schema here returns the language, a one-sentence summary, the full text, and time-stamped segments with a speaker label. Gemini writes the result to `response.text` as JSON because `responseMimeType` is `application/json`.

<CodeTabs labels={["TypeScript (google-genai)", "Python (google-genai)", "cURL"]}>

```typescript shouldWrap
import 'dotenv/config';
import { readFileSync, writeFileSync } from 'node:fs';
import { GoogleGenAI, Type } from '@google/genai';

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
        {
          text: 'Transcribe this recording. Return the language code, a one-sentence summary, the full text, and time-stamped segments with a speaker label for each.',
        },
      ],
    },
  ],
  config: {
    responseMimeType: 'application/json',
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        language: { type: Type.STRING },
        summary: { type: Type.STRING },
        fullText: { type: Type.STRING },
        segments: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              speaker: { type: Type.STRING },
              start: { type: Type.NUMBER },
              end: { type: Type.NUMBER },
              text: { type: Type.STRING },
            },
            required: ['speaker', 'start', 'end', 'text'],
          },
        },
      },
      required: ['language', 'summary', 'fullText', 'segments'],
    },
  },
});

writeFileSync('transcript.json', response.text ?? '{}');
console.log('Wrote transcript.json');
```

```python shouldWrap
import os
from pathlib import Path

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
        (
            "Transcribe this recording. Return the language code, a one-sentence "
            "summary, the full text, and time-stamped segments with a speaker label for each."
        ),
    ],
    config=types.GenerateContentConfig(
        response_mime_type="application/json",
        response_schema=types.Schema(
            type=types.Type.OBJECT,
            properties={
                "language": types.Schema(type=types.Type.STRING),
                "summary": types.Schema(type=types.Type.STRING),
                "fullText": types.Schema(type=types.Type.STRING),
                "segments": types.Schema(
                    type=types.Type.ARRAY,
                    items=types.Schema(
                        type=types.Type.OBJECT,
                        properties={
                            "speaker": types.Schema(type=types.Type.STRING),
                            "start": types.Schema(type=types.Type.NUMBER),
                            "end": types.Schema(type=types.Type.NUMBER),
                            "text": types.Schema(type=types.Type.STRING),
                        },
                        required=["speaker", "start", "end", "text"],
                    ),
                ),
            },
            required=["language", "summary", "fullText", "segments"],
        ),
    ),
)

Path("transcript.json").write_text(response.text or "{}", encoding="utf-8")
print("Wrote transcript.json")
```

```bash shouldWrap
AUDIO_B64=$(base64 < sample.wav | tr -d '\n')

curl -X POST "$NEON_AI_GATEWAY_BASE_URL/gemini/v1beta/models/gemini-3-flash:generateContent" \
  -H "Authorization: Bearer $NEON_AI_GATEWAY_TOKEN" \
  -H "Content-Type: application/json" \
  -d @- <<EOF | jq -r '[.candidates[0].content.parts[] | select(.text) | .text] | join("")' > transcript.json
{
  "contents": [
    {
      "role": "user",
      "parts": [
        { "inlineData": { "mimeType": "audio/wav", "data": "$AUDIO_B64" } },
        { "text": "Transcribe this recording. Return the language code, a one-sentence summary, the full text, and time-stamped segments with a speaker label for each." }
      ]
    }
  ],
  "generationConfig": {
    "responseMimeType": "application/json",
    "responseSchema": {
      "type": "OBJECT",
      "properties": {
        "language": { "type": "STRING" },
        "summary": { "type": "STRING" },
        "fullText": { "type": "STRING" },
        "segments": {
          "type": "ARRAY",
          "items": {
            "type": "OBJECT",
            "properties": {
              "speaker": { "type": "STRING" },
              "start": { "type": "NUMBER" },
              "end": { "type": "NUMBER" },
              "text": { "type": "STRING" }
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

The result is a file like this:

```json
{
  "language": "en",
  "summary": "A test recording for the Neon audio transcription recipe that mentions invoice 1042.",
  "fullText": "Hello, this is a test recording for the Neon audio transcription recipe, invoice number 1042 has a total of $99.",
  "segments": [
    {
      "speaker": "Speaker 1",
      "start": 0,
      "end": 8,
      "text": "Hello, this is a test recording for the Neon audio transcription recipe, invoice number 1042 has a total of $99."
    }
  ]
}
```

Speaker labels are the model's best guess. Gemini doesn't do diarization from voice fingerprints, so treat the labels as a hint when more than one person speaks. The timestamps also come from the model, so check them against the audio when exact timing matters.

If a transcript comes back empty, check the audio MIME type and the file size first. A file whose encoded request body is over 32 MiB returns `413` and never reaches the model.

## Store and search transcripts

The insert reads `transcript.json`, so it runs after the transcription step. Both examples keep the segments as `jsonb`, which lets you query individual segments later without parsing the full text again.

### Insert the transcript

<CodeTabs labels={["TypeScript (pg)", "Python (psycopg)"]}>

```typescript shouldWrap
import 'dotenv/config';
import { readFileSync } from 'node:fs';
import { Pool } from 'pg';

type Transcript = {
  language: string;
  summary: string;
  fullText: string;
  segments: { speaker: string; start: number; end: number; text: string }[];
};

const transcript = JSON.parse(readFileSync('transcript.json', 'utf8')) as Transcript;

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

const { rows } = await pool.query<{ id: string }>(
  `INSERT INTO transcripts (title, language, summary, full_text, segments, audio_url)
   VALUES ($1, $2, $3, $4, $5, $6)
   RETURNING id`,
  [
    'Weekly vendor call',
    transcript.language,
    transcript.summary,
    transcript.fullText,
    JSON.stringify(transcript.segments),
    'https://example.com/audio/sample.wav',
  ],
);

console.log(`Inserted transcript ${rows[0].id}`);
await pool.end();
```

```python shouldWrap
import json
import os

import psycopg
from dotenv import load_dotenv

load_dotenv()

with open("transcript.json", encoding="utf-8") as f:
    transcript = json.load(f)

with psycopg.connect(os.environ["DATABASE_URL"], autocommit=True) as conn:
    row = conn.execute(
        """
        INSERT INTO transcripts (title, language, summary, full_text, segments, audio_url)
        VALUES (%s, %s, %s, %s, %s, %s)
        RETURNING id
        """,
        (
            "Weekly vendor call",
            transcript["language"],
            transcript["summary"],
            transcript["fullText"],
            json.dumps(transcript["segments"]),
            "https://example.com/audio/sample.wav",
        ),
    ).fetchone()

print(f"Inserted transcript {row[0]}")
```

</CodeTabs>

### Search the transcripts

`websearch_to_tsquery` accepts the same syntax a search box does: plain words, quoted phrases, `or`, and a leading minus to exclude a term. The query matches `invoice 1042` against the weighted vector and returns the best match first.

```sql
SELECT id, title,
       ts_rank(search_vector, query) AS rank,
       ts_headline('english', full_text, query,
         'MaxFragments=2, MaxWords=30, MinWords=10') AS excerpt
FROM transcripts, websearch_to_tsquery('english', 'invoice 1042') AS query
WHERE search_vector @@ query
ORDER BY rank DESC
LIMIT 5;
```

The same query from an application:

<CodeTabs labels={["TypeScript (pg)", "Python (psycopg)"]}>

```typescript shouldWrap
import 'dotenv/config';
import { Pool } from 'pg';

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

const { rows } = await pool.query(
  `SELECT id, title,
          ts_rank(search_vector, query) AS rank,
          ts_headline('english', full_text, query,
            'MaxFragments=2, MaxWords=30, MinWords=10') AS excerpt
   FROM transcripts, websearch_to_tsquery('english', $1) AS query
   WHERE search_vector @@ query
   ORDER BY rank DESC
   LIMIT 5`,
  ['invoice 1042'],
);

console.log(rows);
await pool.end();
```

```python shouldWrap
import os

import psycopg
from dotenv import load_dotenv

load_dotenv()

with psycopg.connect(os.environ["DATABASE_URL"]) as conn:
    rows = conn.execute(
        """
        SELECT id, title,
               ts_rank(search_vector, query) AS rank,
               ts_headline('english', full_text, query,
                 'MaxFragments=2, MaxWords=30, MinWords=10') AS excerpt
        FROM transcripts, websearch_to_tsquery('english', %s) AS query
        WHERE search_vector @@ query
        ORDER BY rank DESC
        LIMIT 5
        """,
        ("invoice 1042",),
    ).fetchall()

for row in rows:
    print(row)
```

</CodeTabs>

`ts_headline` wraps matches in `<b>` tags by default. If you render the excerpt as HTML, escape the rest of the text first, or pass `StartSel` and `StopSel` options to use markers your renderer treats as text.

## Limits

- **Request size.** The gateway caps every request body at 32 MiB, before and after decompression. A larger request returns `413`. Base64 adds about a third to the file size, so chunk a long recording before the encoded body reaches the cap.
- **Long recordings.** Split the audio into chunks, transcribe each chunk, and merge the segments. Shift each chunk's `start` and `end` values by the chunk's offset so the merged timeline stays in order.
- **Text-to-speech.** The gateway has no `/v1/audio/speech` route, and no model in the catalog lists audio as an output modality. Generate speech with a provider outside AI Gateway if you need it.
- **Language.** The table's generated column uses the `english` configuration. Change it in the column definition and in the queries when you transcribe another language.

## Next steps

- [Task recipes](/docs/ai-gateway/recipes): more recipes for common tasks
- [Vision, PDF, and audio input](/docs/ai-gateway/recipes/multimodal-input): the input formats and endpoints in one place
- [Gemini API](/docs/ai-gateway/gemini): the endpoint reference for `generateContent`, including `inlineData` and `responseSchema`
- [Full-text search](/guides/full-text-search): index and query text in Postgres

<NeedHelp/>
