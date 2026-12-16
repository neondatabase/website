---
title: Build a searchable AgentPhone call archive with Neon Object Storage and Lakebase Search
subtitle: Archive each AgentPhone call recording and picture message in a private Neon Object Storage bucket, keep the transcripts in Lakebase Postgres on Neon, and search past calls by meaning and by keywords with Lakebase Search and Neon AI Gateway
author: rishi-raj-jain
enableTableOfContents: true
createdAt: '2026-12-16T00:00:00.000Z'
updatedOn: '2026-12-16T09:28:22.471Z'
---

Under [MiFID II](https://www.esma.europa.eu/publications-and-data/interactive-single-rulebook/mifid-ii/article-16-organisational-requirements), the EU's Markets in Financial Instruments Directive, investment firms have to keep client call recordings for five years. In the UK, a customer usually has [six years](https://www.financial-ombudsman.org.uk/consumers/complaints-can-help/expect/time-limits) to complain, and when the Financial Ombudsman Service investigates, it [asks for the relevant call recordings](https://www.financial-ombudsman.org.uk/businesses/resolving-complaint/information-from-financial-businesses). So a business may have to pull one call out of years of them.

[AgentPhone](https://agentphone.ai) records each call and provides you with the transcript once the call is over. Your customers can send picture messages to your agent too, and those messages include links to their media.

In this guide, a [Neon Function](/docs/compute/functions/overview) copies each recording and picture into a private [Neon Object Storage](/docs/storage/overview) bucket, and [Lakebase Search](/docs/ai/lakebase-search) finds past calls by meaning and by keywords, using embeddings from [Neon AI Gateway](/docs/ai-gateway/overview).

## Demo

To find a recording, describe part of the calls you may remember, for example "customer says they were billed twice". In the first call shown below, the caller said "charged twice", not "billed twice", and the embedding still ranks that call first by meaning. Its transcript also has the words "twice" and "billing", so BM25 ranks it first by keywords too, while the other two calls match by meaning only.

![The call archive search page with the query "customer says they were billed twice". The first result, ranked first by meaning and first by keywords, is a call where the caller said they were charged twice for the same repair. Calls about a leaking sink and a water heater follow, ranked by meaning only. Each result has an audio player](/docs/guides/agentphone-call-archive-search.png)

## Prerequisites

- Node.js 22 or later
- A [Neon](https://console.neon.tech/signup) account with [AI Gateway prepaid credits](/docs/ai-gateway/prepaid-credits), which you can buy on any plan
- The [Neon CLI](/docs/cli/install), signed in with `neon login`
- An [AgentPhone](https://agentphone.ai) account, its API key, and a phone number with an agent attached

## Architecture

<InlineSvg src="/docs/guides/agentphone-searchable-call-archive-neon-object-storage-architecture.svg" title="A caller phones or texts AgentPhone. When a call ends, AgentPhone sends agent.call_ended to the callarchive Neon Function, and picture messages arrive as agent.message. The Neon Function pulls each recording from AgentPhone, saves recordings and pictures in Object Storage, embeds each transcript with AI Gateway, and stores calls and messages in Postgres, where Lakebase Search indexes the embeddings and the transcript text. Your app's search page sends a question to the Neon Function and gets the closest matches by meaning and keywords back with presigned recording URLs." />

AgentPhone answers your number and runs the conversation, either with an agent it hosts or with a webhook of your own, like the one in [Build an AgentPhone voice agent with Neon Functions and AI Gateway](/guides/agentphone-voice-agent-neon-functions). The archive sits beside that agent and never replies to callers, because the Neon Function only listens for two events:

- `agent.call_ended`, which carries the transcript
- `agent.message`, which carries the links to any pictures

Recordings and pictures stay in a private bucket in [Neon Object Storage](/docs/storage/overview), and your app plays a recording through a [presigned URL](/docs/storage/objects#presigned-urls) that works for 15 minutes.

<Steps>

## Clone the repository

Clone the example repository and install its dependencies:

```bash filename="Terminal"
git clone https://github.com/rishi-raj-jain/agentphone-call-archive
cd agentphone-call-archive
npm install
```

The Neon Function uses these packages:

- `agentphone` to verify the webhook signatures
- `ai` and `@neon/ai-sdk-provider` to create embeddings through Neon AI Gateway
- `aws4fetch` to sign Object Storage requests and presign recording URLs
- `pg` to query Postgres, and `@neon/functions` for `waitUntil` and `attachDatabasePool`

Copy the environment variable file, create a Neon project in a region where [Neon Functions are available](/docs/compute/functions/overview), and link the directory to it with the project ID from the output:

```bash filename="Terminal"
cp .env.example .env.local
neon projects create --name agentphone-call-archive \
  --region-id aws-us-east-2
neon link --project-id <project-id>
```

The CLI adds `DATABASE_URL`, `NEON_BRANCH_ID`, and `NEON_FUNCTION_HOST_SUFFIX` to `.env.local`, where you also set `AGENTPHONE_API_KEY` to your AgentPhone API key and `ARCHIVE_TOKEN` to a random value, such as the output of `openssl rand -hex 32`.

## Create the database schema

`schema.sql` turns on Lakebase Search and creates the `calls` table with two search indexes:

```sql filename="schema.sql" {1-2,12-13,21-24} collapse={5-10, 14-17}
CREATE EXTENSION IF NOT EXISTS lakebase_vector CASCADE;
CREATE EXTENSION IF NOT EXISTS lakebase_text CASCADE;

CREATE TABLE calls (
  call_id          text PRIMARY KEY,
  caller           text NOT NULL,
  direction        text NOT NULL,
  ended_at         timestamptz NOT NULL,
  duration_seconds real,
  transcript       jsonb NOT NULL,
  transcript_text  text NOT NULL,
  transcript_tsv   tsvector GENERATED ALWAYS AS
                     (to_tsvector('english', transcript_text)) STORED,
  summary          text,
  recording_key    text,
  recording_type   text,
  recording_bytes  bigint,
  embedding        vector(1024)
);

CREATE INDEX calls_embedding_idx ON calls
  USING lakebase_ann (embedding vector_cosine_ops);
CREATE INDEX calls_transcript_bm25 ON calls
  USING lakebase_bm25 (transcript_tsv);
```

- `lakebase_vector` adds the `lakebase_ann` index for vector search and `lakebase_text` adds the `lakebase_bm25` index for keyword search. `CASCADE` also installs the extensions that both of them depend on.
- `transcript_text` stores the transcript as plain text, and Postgres keeps `transcript_tsv` in sync with it as a generated column that `calls_transcript_bm25` indexes for BM25.
- `embedding` stores the 1024 numbers that `qwen3-embedding-0-6b` returns for each call, and `calls_embedding_idx` indexes them for cosine distance.

The file also creates a `messages` table with one row per text message. Its `media` column lists the key, type, and size of each picture.

Run `schema.sql` on the linked branch with [`neon psql`](/docs/cli/psql):

```bash filename="Terminal"
npm run db:schema
```

## Register the webhook and deploy

The Neon Function's URL is `https://<NEON_BRANCH_ID>-callarchive<NEON_FUNCTION_HOST_SUFFIX>`, so you can register it as the project's webhook in AgentPhone before the first deploy:

```bash filename="Terminal"
source .env.local
URL="https://${NEON_BRANCH_ID}-callarchive${NEON_FUNCTION_HOST_SUFFIX}"
curl -s https://api.agentphone.ai/v1/webhooks \
  -H "Authorization: Bearer $AGENTPHONE_API_KEY" \
  -H 'Content-Type: application/json' \
  -d @- <<EOF
{ "url": "$URL" }
EOF
```

The project's webhook receives events from every agent without a webhook of its own. An agent with its own webhook, such as the one in [Build an AgentPhone voice agent with Neon Functions and AI Gateway](/guides/agentphone-voice-agent-neon-functions), sends its events there instead. Set `AGENTPHONE_WEBHOOK_SECRET` in `.env.local` to the `secret` from the response, then deploy the Neon Function, the bucket, and AI Gateway:

```bash filename="Terminal"
npm run deploy
```

## Archive a call and a picture

Call your AgentPhone number and talk to the agent for a few seconds. When you hang up, the call appears in Postgres, and its recording appears in the bucket a few seconds later. To check both, open a SQL shell with `neon psql` and run:

```sql filename="SQL"
SELECT call_id, round(duration_seconds) AS secs, recording_bytes,
       embedding IS NOT NULL AS embedded
FROM calls
ORDER BY ended_at;
```

```text
          call_id          | secs | recording_bytes | embedded
---------------------------+------+-----------------+----------
 cmxp526i96jicd58reu8bbmhe |   27 |         1273950 | t
 cmxp52yub6kgod58r8qoc0owa |   27 |         1297998 | t
 cmxp53r986levd58r806765bh |   26 |         1269390 | t
```

Send a picture message to the same number, and it appears in `messages` with the bucket key of its first picture:

```sql filename="SQL"
SELECT body, media->0->>'key' AS picture
FROM messages;
```

```text
               body               |                picture
----------------------------------+---------------------------------------
 Photo of the leak under the sink | media/cmxp2nlp10z2o5rhpu3xs2576/0.png
```

List the bucket's objects with the Neon CLI to see each recording and picture:

```bash filename="Terminal"
neon buckets object list call-archive --recursive
```

```text
Key                                       Size     Last Modified         Etag
media/cmxp2nlp10z2o5rhpu3xs2576/0.png     1593     2026-12-15T20:26:25Z  9ae28e5d2a9912574d9ec62bfb0939f8
recordings/cmxp526i96jicd58reu8bbmhe.wav  1273950  2026-12-15T20:13:33Z  222ef9daee8fdfea806f4fc5bda844d0
recordings/cmxp52yub6kgod58r8qoc0owa.wav  1297998  2026-12-15T20:14:10Z  bc29068075f2be7762dfb8823f5a3575
recordings/cmxp53r986levd58r806765bh.wav  1269390  2026-12-15T20:14:46Z  88020cae20b4f4ecb8fecea121a178ec
```

To download one of them, pass its key to `neon buckets object get`:

```bash filename="Terminal"
neon buckets object get \
  call-archive/recordings/cmxp52yub6kgod58r8qoc0owa.wav
```

## Search past calls

Open the Neon Function URL in a browser, enter your `ARCHIVE_TOKEN` when the page asks, and search, as in the [Demo](#demo). The page calls `GET /search`, which you can also call from your own backend:

```bash filename="Terminal"
source .env.local
URL="https://${NEON_BRANCH_ID}-callarchive${NEON_FUNCTION_HOST_SUFFIX}"
curl -s -G "$URL/search" \
  --data-urlencode "q=customer says they were billed twice" \
  -H "Authorization: Bearer $ARCHIVE_TOKEN"
```

The response lists up to five calls, and the first two look like this:

```json shouldWrap
{
  "query": "customer says they were billed twice",
  "results": [
    {
      "call_id": "cmxp52yub6kgod58r8qoc0owa",
      "caller": "web",
      "ended_at": "2026-12-15T20:14:08.363Z",
      "summary": null,
      "caller_said": "Hi. I got an invoice for last week's visit, and I think I was charged twice for the same repair. Can you check? Great. Thank you. Bye.",
      "meaning_rank": 1,
      "keyword_rank": 1,
      "score": 0.0328,
      "recording_url": "https://<branch-id>.storage.c-8.us-east-2.aws.neon.tech/call-archive/recordings/cmxp52yub6kgod58r8qoc0owa.wav?X-Amz-Expires=900&..."
    },
    {
      "call_id": "cmxp53r986levd58r806765bh",
      "caller": "web",
      "ended_at": "2026-12-15T20:14:44.492Z",
      "summary": null,
      "caller_said": "Hi. This is Sam Rivera. My kitchen sink is leaking under the cabinet. Can someone come tomorrow morning? Yes. Nine AM works. Thank you. Bye.",
      "meaning_rank": 2,
      "keyword_rank": null,
      "score": 0.0161,
      "recording_url": "https://<branch-id>.storage.c-8.us-east-2.aws.neon.tech/call-archive/recordings/cmxp53r986levd58r806765bh.wav?X-Amz-Expires=900&..."
    }
  ]
}
```

`meaning_rank` is the call's place in the vector search, and `keyword_rank` is its place in the BM25 search, or `null` when none of the words match. `score` combines the two, so a call near the top of both lists comes first.

These calls were made from a browser using the [AgentPhone Web SDK](https://www.npmjs.com/package/agentphone-web-sdk), so `caller` is `web` instead of a phone number, and `summary` is `null` because AgentPhone sent no call analysis for them. A `recording_url` expires after 15 minutes, and searching again gives you a new one.

</Steps>

## Review the archive Neon Function

The [call archive Neon Function](https://github.com/rishi-raj-jain/agentphone-call-archive/blob/main/functions/call-archive.ts) handles the webhooks and the search. It also serves the [search page](https://github.com/rishi-raj-jain/agentphone-call-archive/blob/main/functions/search-page.ts) at `GET /`, which holds no data and calls `/search` with your token.

### Verify webhooks and skip retries

<InlineSvg src="/docs/guides/agentphone-searchable-call-archive-neon-object-storage-retries.svg" title="Two deliveries of agent.call_ended for the same call. On the first delivery, the Neon Function runs INSERT … ON CONFLICT DO NOTHING, Postgres inserts one row, and the Neon Function returns 200 and then archives the call. On a retry with the same callId, the same INSERT inserts no rows, so the Neon Function returns 200 and archives nothing." />

```ts {9,17,21} collapse={11-16}
async function saveCall(data: CallEndedData) {
  const caller = data.direction === 'outbound' ? data.to : data.from;
  // A retry has the same callId, so it inserts and archives nothing.
  const { rowCount } = await pool.query(
    `INSERT INTO calls
       (call_id, caller, direction, ended_at, duration_seconds,
        transcript, transcript_text, summary)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     ON CONFLICT (call_id) DO NOTHING`,
    [
      data.callId,
      caller,
      data.direction,
      data.endedAt,
      data.durationSeconds ?? null,
      JSON.stringify(data.transcript),
      transcriptText(data.transcript),
      data.summary ?? null,
    ]
  );
  if (rowCount) waitUntil(archiveCall(data));
}
```

`constructEvent()` checks the `X-Webhook-Signature` header against an HMAC-SHA256 of the timestamp and the raw body, rejects any delivery more than 5 minutes old, then parses the event. When a call ends, `saveCall()` inserts the call and returns `200`. AgentPhone retries `agent.call_ended` with the same `callId` when the Neon Function doesn't return a 2xx, and a retry inserts nothing, so the archive gets each call once.

The row includes `transcript_text`, so the BM25 index can match the call before its embedding is ready. The rest of the work runs in [`waitUntil`](/docs/compute/functions/reference/runtime-limits), after the response.

### Store recordings and embeddings

<InlineSvg src="/docs/guides/agentphone-searchable-call-archive-neon-object-storage-archive-steps.svg" title="When agent.call_ended arrives, the Neon Function inserts the call and returns 200 to AgentPhone. The rest runs in waitUntil after the response. Neon AI Gateway embeds the summary and transcript, and Postgres saves the embedding. The Neon Function then downloads the recording from AgentPhone, waiting 10 seconds and trying again on a 404, up to 6 tries. It puts the WAV into Object Storage under recordings/ and saves the recording key, type, and size in Postgres." />

```ts {5,11,25,36-37} collapse={38-43}
// The recording can take a few seconds to be ready after the call ends.
async function fetchRecording(callId: string): Promise<Response | null> {
  for (let attempt = 0; attempt < 6; attempt++) {
    const res = await fetch(
      `https://api.agentphone.ai/v1/calls/${callId}/recording`
    );
    if (res.ok) return res;
    if (res.status !== 404) {
      throw new Error(`Recording for ${callId} returned ${res.status}`);
    }
    await new Promise((resolve) => setTimeout(resolve, 10_000));
  }
  return null;
}

// One line per turn, for the BM25 index and the embedding.
function transcriptText(transcript: TranscriptTurn[]): string {
  return transcript.map((turn) => turn.content.trim()).join('\n');
}

async function archiveCall(data: CallEndedData) {
  const text = [data.summary, transcriptText(data.transcript)]
    .filter(Boolean)
    .join('\n');
  const { embedding } = await embed({ model: embeddingModel, value: text });
  await pool.query('UPDATE calls SET embedding = $2 WHERE call_id = $1', [
    data.callId,
    JSON.stringify(embedding),
  ]);

  const recording = await fetchRecording(data.callId);
  if (!recording) return;
  const type =
    recording.headers.get('content-type') ?? 'application/octet-stream';
  const bytes = await recording.arrayBuffer();
  const key = `recordings/${data.callId}.${EXTENSIONS[type] ?? 'bin'}`;
  await putObject(key, bytes, type);
  await pool.query(
    `UPDATE calls
     SET recording_key = $2, recording_type = $3, recording_bytes = $4
     WHERE call_id = $1`,
    [data.callId, key, type, bytes.byteLength]
  );
}
```

`archiveCall()` embeds the summary and the transcript through AI Gateway, then downloads the audio from `GET /v1/calls/{id}/recording`, which needs only the call ID. While the endpoint returns `404`, it tries up to six times, 10 seconds apart. The recording goes into the bucket under `recordings/` with an extension from its `Content-Type`. In testing, recordings came through as WAV files of about 48 KB per second of audio.

### Copy picture messages

```ts {3-4,12}
// Send the API key to AgentPhone only, never to another host.
const headers: Record<string, string> =
  new URL(url).hostname === 'api.agentphone.ai'
    ? { Authorization: `Bearer ${process.env.AGENTPHONE_API_KEY}` }
    : {};
const res = await fetch(url, { headers });
if (!res.ok) {
  throw new Error(`Media ${index} of ${messageId} returned ${res.status}`);
}
const type = res.headers.get('content-type') ?? 'application/octet-stream';
const bytes = await res.arrayBuffer();
const key = `media/${messageId}/${index}.${EXTENSIONS[type] ?? 'bin'}`;
await putObject(key, bytes, type);
```

For a message with media, `saveMessage()` inserts the message, and `storeMedia()` copies each file under `media/<messageId>/`. It sends your API key only if a media URL is on `api.agentphone.ai`, so a link to another host never sees it.

### Search by meaning and keywords

<InlineSvg src="/docs/guides/agentphone-searchable-call-archive-neon-object-storage-hybrid-search.svg" title="The question “customer says they were billed twice” is searched two ways. Neon AI Gateway turns it into an embedding, and lakebase_ann ranks calls by meaning: the invoice call first, the sink call second, and the water heater call third. The question's words go to lakebase_bm25, which ranks the invoice call first and matches no other call. RRF gives each call 1/(60 + rank) for each list it appears in and adds them up, so the invoice call scores 1/61 + 1/61 = 0.0328, the sink call 1/62 = 0.0161, and the water heater call 1/63 = 0.0159." />

```ts {10,22-24,27,38-39} collapse={33-35, 48-53}
// GET /search?q=... ranks calls by meaning and by keywords with Lakebase
// Search, fuses the two rankings with RRF, and returns the top five calls,
// each with a recording link.
async function search(query: string): Promise<Response> {
  const { embedding } = await embed({ model: embeddingModel, value: query });
  const { rows } = await pool.query(
    `WITH by_meaning AS (
       SELECT call_id, RANK() OVER (ORDER BY distance) AS rank
       FROM (
         SELECT call_id, embedding <=> $1 AS distance
         FROM calls
         WHERE embedding IS NOT NULL
         ORDER BY distance
         LIMIT 40
       ) nearest
     ),
     by_keywords AS (
       SELECT call_id, RANK() OVER (ORDER BY score) AS rank
       FROM (
         SELECT call_id, score
         FROM (
           SELECT call_id, transcript_tsv <@> to_bm25query(
             to_tsvector('english', $2), 'calls_transcript_bm25'
           ) AS score
           FROM calls
         ) scored
         WHERE score < 0
         ORDER BY score, call_id
         LIMIT 40
       ) matched
     )
     SELECT c.call_id, c.caller, c.ended_at, c.summary, c.recording_key,
            (SELECT string_agg(btrim(turn->>'content'), ' ')
             FROM jsonb_array_elements(c.transcript) AS turn
             WHERE turn->>'role' = 'user') AS caller_said,
            m.rank::int AS meaning_rank,
            k.rank::int AS keyword_rank,
            round(COALESCE(1.0 / (60 + m.rank), 0)
                  + COALESCE(1.0 / (60 + k.rank), 0), 4)::float8 AS score
     FROM calls c
     LEFT JOIN by_meaning m USING (call_id)
     LEFT JOIN by_keywords k USING (call_id)
     WHERE m.call_id IS NOT NULL OR k.call_id IS NOT NULL
     ORDER BY score DESC, c.call_id
     LIMIT 5`,
    [JSON.stringify(embedding), query]
  );
  const results = await Promise.all(
    rows.map(async ({ recording_key, ...call }) => ({
      ...call,
      recording_url: recording_key ? await presign(recording_key) : null,
    }))
  );
  return Response.json({ query, results });
}
```

`GET /search?q=...` checks the `ARCHIVE_TOKEN` bearer token, embeds the question with the same model as the calls, and then runs both Lakebase Search engines in one SQL query:

- `by_meaning` takes the 40 calls closest to the question by cosine distance (`<=>`), which `calls_embedding_idx` serves.
- `by_keywords` scores each transcript against the question's words with BM25 (`<@>`) and keeps the 40 best. BM25 scores are negative, and a transcript with none of the words scores `0`, so `score < 0` leaves it out.
- The outer `SELECT` gives each call `1 / (60 + rank)` for its place in each list and adds the two. This is Reciprocal Rank Fusion (RRF), and it needs no extra model call.

To tune the number of candidates or the RRF constant, see [Optimize Lakebase Search](/docs/ai/lakebase-search-optimization).

### Sign recording URLs

```ts {3,5}
// A presigned GET URL that works for 15 minutes.
async function presign(key: string): Promise<string> {
  const signed = await s3.sign(`${objectUrl(key)}?X-Amz-Expires=900`, {
    method: 'GET',
    aws: { signQuery: true },
  });
  return signed.url;
}
```

`aws4fetch` signs the query string instead of a header, so the URL works in an `<audio>` element or a browser tab with no credentials until it expires after 15 minutes.

### Configure Neon

[`neon.ts`](/docs/reference/neon-ts) declares everything the archive uses on the branch:

```ts filename="neon.ts" {4-6} collapse={13-21}
import { defineConfig } from '@neon/config/v1';

export default defineConfig({
  aiGateway: true,
  buckets: {
    'call-archive': {},
  },
  functions: {
    callarchive: {
      name: 'AgentPhone call archive',
      source: './functions/call-archive.ts',
      env: {
        AGENTPHONE_API_KEY: {
          value: process.env.AGENTPHONE_API_KEY,
          required: true,
        },
        AGENTPHONE_WEBHOOK_SECRET: {
          value: process.env.AGENTPHONE_WEBHOOK_SECRET,
          required: true,
        },
        ARCHIVE_TOKEN: { value: process.env.ARCHIVE_TOKEN, required: true },
      },
    },
  },
});
```

- `aiGateway: true` turns on AI Gateway and injects its credentials into the Neon Function.
- `buckets` creates the private `call-archive` bucket and injects the Object Storage credentials.
- `functions` declares the `callarchive` Neon Function and its variables, and `neon deploy` fails if any of them is unset.

## Production considerations

- Recordings and transcripts are personal data, so tell callers that calls are recorded and check the consent rules where you and your callers are.
- To delete recordings after your retention period, delete the rows and their objects together, for example with `neon buckets object delete` for each `recording_key`.
- `lakebase_bm25` updates its corpus statistics when `VACUUM` runs, so after you import a large batch of older calls, run `VACUUM calls` to keep keyword scores accurate, as the [lakebase_text](/docs/extensions/lakebase-text) reference describes.
- `ARCHIVE_TOKEN` gives full search access, so keep it out of shared links and rotate it by changing `.env.local` and deploying again.

<NeedHelp/>
