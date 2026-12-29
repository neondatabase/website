---
title: Archive Neon AI Gateway requests and responses in Object Storage
subtitle: Deploy a Neon AI Gateway proxy on Neon Functions with a module that saves each request and its final response as a JSON object in a Neon Object Storage bucket, with a Postgres row for search, JSONL exports for evals, and scheduled deletion.
author: rishi-raj-jain
enableTableOfContents: true
excludeFromBlog: true
createdAt: '2026-12-25T10:00:00.000Z'
updatedOn: '2026-12-29T11:26:29.276Z'
---

To keep a copy of prompts and responses from [Neon AI Gateway](/docs/ai-gateway/overview) next to its [log lines](/docs/ai-gateway/logs), deploy the [AI Gateway proxy](/guides/ai-gateway-proxy-neon-functions) on Neon Functions with its archive module. You start from an example app. For the keys and teams you pick, the module saves each request body, final response text, usage, and caller as a JSON object in a private [Object Storage](/docs/storage/overview) bucket. Each record gets a row in Postgres that holds its object key, so you can search the records with SQL.

In this guide, you'll turn the archive on for a key or a team, search the records, export an evals dataset, and delete old records on a schedule.

## Demo

Here's Claude Code 2.1.358 working through the proxy, then one of its archived records, and then a search and an export over archived support questions:

<Tabs labels={["Claude Code", "Record", "Search", "Export"]}>

<TabItem>

**Claude Code** runs a session on Sonnet 5.5. Its proxy key belongs to a team with the archive on, so every model request in the session is saved.

![Claude Code writing and running primes.mjs on Sonnet 5.5 through the AI Gateway proxy](https://cdn.neonapi.io/public/guides/ai-gateway-proxy-request-archive/ai-gateway-proxy-request-archive-session.png)

</TabItem>

<TabItem>

**Record** is the session's last request, downloaded with `neon buckets object get`. It holds the prompt that Claude Code sent, the reply it streamed back, and the token usage.

![The JSON record of a Claude Code request, with the caller, the agent=claude-code tag, the prompt, the response text, and the usage](https://cdn.neonapi.io/public/guides/ai-gateway-proxy-request-archive/ai-gateway-proxy-request-archive-record.png)

</TabItem>

<TabItem>

**Search** runs a full-text query on the `archive_records` table. It finds a team's support questions by the words in them.

![A neon psql query that returns three archived support questions with their key ID, model, and tags](https://cdn.neonapi.io/public/guides/ai-gateway-proxy-request-archive/ai-gateway-proxy-request-archive-search.png)

</TabItem>

<TabItem>

**Export** writes three archived requests to a JSONL dataset. The runner from the evals recipe then grades that dataset across three models.

![The export command writing dataset.jsonl, three lines of the file, and an eval table for gpt-6-luna, claude-sonnet-5-5, and gemini-3-8-flash](https://cdn.neonapi.io/public/guides/ai-gateway-proxy-request-archive/ai-gateway-proxy-request-archive-export.png)

</TabItem>

</Tabs>

## Understand how the proxy archives requests

Here's the path a request takes. The module's `before()` hook decides whether to archive the request, based on the proxy key's metadata, the key's team, and an optional header. It also asks the base proxy to keep the response text. The proxy forwards the request and streams the reply to the caller as usual. Once the last byte reaches the caller, the module's `after()` hook runs in `waitUntil`. It rebuilds the final message from the stream, writes the record to the `ai-archive` bucket, and inserts its row into the `archive_records` table. A daily schedule trigger calls a route on the proxy that deletes records older than the retention period:

<InlineSvg src="/docs/guides/ai-gateway-proxy-request-archive/ai-gateway-proxy-request-archive-flow.svg" title="Callers such as SDKs, curl, and Claude Code send requests with a proxy key, and optional x-proxy-archive and x-proxy-tags headers, to the proxy on a Neon Function. The archive module checks the key's metadata and the archive_teams table, the proxy forwards the request to Neon AI Gateway paths such as /v1/chat/completions, /openai/v1/responses, /anthropic/v1/messages, and /gemini/v1beta, and streams the reply back. After the reply ends, the module writes one JSON record to the ai-archive bucket in Object Storage and one row to the archive_records table in Postgres. A daily schedule trigger calls the proxy's retention route, which deletes old day folders and rows." />

## Prerequisites

- A Neon account with [AI Gateway prepaid credits](/docs/ai-gateway/prepaid-credits), and a project in a region where Neon Functions, AI Gateway, and [Object Storage](/docs/storage/overview#limits) are all available, such as AWS US East (Ohio)
- The [Neon CLI](/docs/cli/install) 9.19.0 or later, installed with `npm i -g neon@latest` and logged in, because the [`type: 'config'`](/docs/reference/neon-ts#functions) setting in `neon.ts` needs it
- Node.js 24, which runs the TypeScript scripts in this guide without a build step

The example app already includes the proxy from [Run an API-compatible proxy for Neon AI Gateway on Neon Functions](/guides/ai-gateway-proxy-neon-functions), so there's nothing to deploy first. That guide covers how the proxy checks keys, forwards requests, and reads token usage.

<Steps>

## Create the Neon Function app

The example has the proxy and the archive module in it. Clone it, install its dependencies, and then read through the parts that archive requests:

```bash filename="Terminal"
git clone https://github.com/rishi-raj-jain/neon-ai-gateway-proxy-request-archive
cd neon-ai-gateway-proxy-request-archive
npm install
```

These are the main dependencies it installs:

- `hono` to serve the proxy's routes on a Neon Function
- `pg` to read proxy keys and write archive rows, through a pool that `@neon/functions` attaches to the function
- `@aws-sdk/client-s3` to write records to the bucket and delete old ones
- `@aws-sdk/s3-request-presigner` to sign download URLs in `scripts/archive.ts`
- The OpenAI, Anthropic, Google Gen AI, and AI SDKs, for the clients in `examples/`

Next, copy the environment file, which `neon link` and `neon deploy` fill in:

```bash filename="Terminal"
cp .env.example .env.local
```

## Link the project and create the tables

Link the folder to your Neon project and branch. The CLI saves the link in a `.neon` file and copies `DATABASE_URL` into `.env.local`:

```bash filename="Terminal"
neon link
```

`schema.sql` creates the proxy's own tables, and `archive.sql` creates the archive tables. Run both on the linked branch with [`neon psql`](/docs/cli/psql):

```bash filename="Terminal"
neon psql -- -f schema.sql
neon psql -- -f archive.sql
```

```sql filename="archive.sql"
-- Teams whose requests are archived. A key's meta.archive (true or false) overrides its team.
CREATE TABLE IF NOT EXISTS archive_teams (
  team       text PRIMARY KEY,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- One row per archived request. The full record is the JSON object at object_key.
CREATE TABLE IF NOT EXISTS archive_records (
  request_id    text PRIMARY KEY,
  created_at    timestamptz NOT NULL,
  object_key    text NOT NULL,
  key_id        text NOT NULL,
  user_id       text,
  team          text,
  dialect       text NOT NULL,
  model         text,
  stream        boolean NOT NULL,
  status        int NOT NULL,
  input_tokens  int,
  output_tokens int,
  first_byte_ms int,
  duration_ms   int NOT NULL,
  tags          jsonb NOT NULL DEFAULT '{}',
  preview       text,
  search        tsvector
);

CREATE INDEX IF NOT EXISTS archive_records_created_at_idx ON archive_records (created_at);
CREATE INDEX IF NOT EXISTS archive_records_key_idx ON archive_records (key_id, created_at);
CREATE INDEX IF NOT EXISTS archive_records_tags_idx ON archive_records USING gin (tags);
CREATE INDEX IF NOT EXISTS archive_records_search_idx ON archive_records USING gin (search);
```

- `archive_teams` lists the teams whose requests are archived.
- `archive_records` has one row per record. Each row stores the object key, the caller, the model, the status, the token counts, the timings, and the tags. `preview` keeps the first 200 characters of the prompt. `search` is a full-text index of the prompt and the response, and the full text stays in the bucket.

## Understand the archive module

The module's code is in `src/policies/archive.ts`. This is its `before()` hook, which decides whether a request gets archived:

```ts filename="src/policies/archive.ts"
  async before(ctx) {
    const pairs = (ctx.req.headers.get('x-proxy-tags') ?? '')
      .split(',')
      .map((p) => p.trim())
      .filter(Boolean);
    if (pairs.length > MAX_TAGS || !pairs.every((p) => TAG.test(p))) {
      const message = `x-proxy-tags must be up to ${MAX_TAGS} comma-separated key=value pairs`;
      return errorResponse(ctx, 400, 'invalid_tags', message);
    }
    const tags: Record<string, string> = Object.fromEntries(pairs.map((p) => p.split('=')));
    const skip = ctx.req.headers.get('x-proxy-archive') === 'off';
    if (skip || ctx.req.dialect === 'models') return;

    const flag = ctx.caller.meta.archive;
    const on = typeof flag === 'boolean' ? flag : await teamArchives(ctx.caller.team);
    if (!on) return;
    ctx.captureResponse = true;
    ctx.state.archive = { tags };
  },
```

- `before()` rejects a malformed `x-proxy-tags` header. The rules are in [Tag requests](#tag-requests). It skips any request with `x-proxy-archive: off`, and it never archives model lists. A boolean `archive` in the key's metadata decides for that key. A key without one follows its team. Each isolate caches a team's answer for 30 seconds, so adding or removing a team can take that long to take effect.
- Setting `ctx.captureResponse` tells the base proxy to pass the full response body to `after()`. For a stream, that body is the raw SSE text.

The `after()` hook starts by building the object key from the request date and the proxy key ID:

```ts filename="src/policies/archive.ts"
  async after(ctx, res, usage) {
    const opts = ctx.state.archive as { tags: Record<string, string> } | undefined;
    if (!opts || ctx.state.blockedBy) return;

    const startedAt = new Date(ctx.startedAt);
    const day = startedAt.toISOString().slice(0, 10).replaceAll('-', '/');
    const objectKey = `requests/${day}/${ctx.caller.keyId}/${ctx.requestId}.json`;
```

- The key looks like `requests/2026/12/25/2d0672e4/<request-id>.json`. Every record from one day shares a folder. The rest of `after()` builds the record, writes the object, and then inserts the row.
- The `search` column indexes the first 50,000 characters of the prompt and of the response. The cap exists because a Postgres [`tsvector` must be smaller than 1 MB](https://www.postgresql.org/docs/current/textsearch-limitations.html).
- Postgres can't store the [NUL character](https://www.postgresql.org/docs/current/datatype-character.html) in text. For that reason, `pgText()` removes it from `preview` and `search`. The object in the bucket keeps the original text.
- `routes()` adds the route the retention trigger calls. [Delete old records](#delete-old-records) covers it.

`src/policies/archive-text.ts` rebuilds the text that goes into the record and the row:

- `promptText()` returns the last text part of the last user message that has text. Claude Code puts its system reminders ahead of the prompt you type. A turn that only returns tool results has no text, so the function skips it. That keeps the prompt as the one a person wrote.
- `responseText()` accepts three shapes: the `data:` lines of a stream, a JSON array, or a single JSON body. For Chat Completions, it joins deltas and tool call fragments by their index. For the Responses API, it reads the final `response.completed` event. For Anthropic, it joins the text and tool input deltas. For Gemini, it joins the parts and skips thought parts. Embeddings keep only the vector count and dimensions.
- If the status is `400` or above, or a `200` stream contains an error event, the module fills in `error`.

`src/policies.ts` registers the module after the proxy's request log. To add another module, such as the [cost logs module](/guides/ai-gateway-proxy-cost-logs-traces), put it in this list:

```ts filename="src/policies.ts"
// before() and after() run in this order, and each forward() wraps the ones after it.
export const policies: Policy[] = [requestLog, archive];
```

## Set the retention period and the schedule

The `neon.ts` file declares the bucket, the retention period, and the daily trigger, next to the function:

```ts filename="neon.ts"
      env: {
        ARCHIVE_RETENTION_DAYS: {
          value: process.env.ARCHIVE_RETENTION_DAYS ?? '30',
          required: true,
          type: 'config',
        },
      },
    },
  },
  buckets: {
    'ai-archive': {},
  },
  triggers: {
    'archive-retention': {
      type: 'schedule',
      function: 'proxy',
      cron: '0 3 * * *',
      functionPath: '/_proxy/archive/retention',
    },
  },
```

- `ai-archive` gets the default `private` [access level](/docs/storage/buckets#access-levels), so nobody reads its records without a credential or a presigned URL.
- `ARCHIVE_RETENTION_DAYS` is a [config variable](/docs/compute/functions/environment-variables#secrets-and-config-variables), so `neon functions get proxy --list-env-variables` shows its value.
- The `archive-retention` [schedule trigger](/docs/compute/functions/triggers/schedule) sends a `POST` to `/_proxy/archive/retention` every day at 03:00 UTC.

## Deploy and archive a request

Deploy the proxy:

```bash filename="Terminal"
neon deploy
```

The deploy creates the function, the bucket, and the trigger. It prints the function URL and copies the bucket's `AWS_*` variables into `.env.local`, which the scripts in this guide read. The deployed function gets the same variables injected, as [Neon-injected variables](/docs/compute/functions/environment-variables#neon-injected-variables) describes. Save the URL in `PROXY_URL`:

```bash filename="Terminal"
export PROXY_URL=https://your-proxy.example.com
```

Create a key with the archive turned on in its metadata:

```bash filename="Terminal"
node --env-file=.env.local scripts/keys.ts create --name alex-archive --user alex --meta '{"archive": true}'
```

The script prints the key once and keeps only its hash. Paste it at the `read -rs` prompt, which keeps it out of your shell history:

```bash filename="Terminal"
read -rs PROXY_KEY && export PROXY_KEY
```

Then send a request:

```bash filename="Terminal"
curl -s "$PROXY_URL/v1/chat/completions" \
  -H "Authorization: Bearer $PROXY_KEY" \
  -H 'content-type: application/json' \
  -d '{"model": "gpt-5-4-mini", "messages": [{"role": "user", "content": "Name three prime numbers."}]}'
```

The row shows up in Postgres a moment after the response returns:

```bash filename="Terminal"
neon psql -- -c "SELECT request_id, object_key, model, status, preview FROM archive_records ORDER BY created_at DESC LIMIT 1"
```

```text filename="Output"
              request_id              |                               object_key                               |    model     | status |          preview
--------------------------------------+------------------------------------------------------------------------+--------------+--------+---------------------------
 efdcd6d9-b45f-48a0-b884-d977fff7e2ec | requests/2026/12/25/2d0672e4/efdcd6d9-b45f-48a0-b884-d977fff7e2ec.json | gpt-5-4-mini |    200 | Name three prime numbers.
(1 row)
```

</Steps>

## Choose which requests are archived

The archive stays off unless a key or its team turns it on. That lets you archive one evaluation key, or one team's traffic, without storing everything else. It covers only the requests that go through the proxy, as the base guide's [Understand the limits of a proxy](/guides/ai-gateway-proxy-neon-functions#understand-the-limits-of-a-proxy) section describes.

### Archive requests for a key

You can set `archive` in the key's metadata when you create the key, or change it for an existing key in SQL. The base proxy caches key lookups for 30 seconds, so the change can take up to that long to apply:

```bash filename="Terminal"
neon psql -- -c "UPDATE proxy_keys SET meta = meta || '{\"archive\": true}' WHERE id = '736c7485'"
```

Set `"archive": false` to turn the archive off for that key, even when its team has it on.

### Archive requests for a team

Add a team to `archive_teams` to archive every key with a matching `team`, unless the key's own metadata says otherwise:

```bash filename="Terminal"
neon psql -- -c "INSERT INTO archive_teams (team) VALUES ('research')"
node --env-file=.env.local scripts/keys.ts create --name kai-research --user kai --team research
```

To stop archiving the team, delete its row from `archive_teams`.

### Skip one request

A caller can send `x-proxy-archive: off` to skip the archive for one request, whatever its key or team says. The base proxy forwards only [an allowlist of request headers](/guides/ai-gateway-proxy-neon-functions#forward-requests-to-the-gateway), so neither this header nor `x-proxy-tags` reaches the gateway. Here's how each client sends it:

<CodeTabs labels={["curl", "OpenAI SDK", "AI SDK"]}>

```bash filename="Terminal"
curl -s "$PROXY_URL/v1/chat/completions" \
  -H "Authorization: Bearer $PROXY_KEY" \
  -H 'content-type: application/json' \
  -H 'x-proxy-archive: off' \
  -d '{"model": "gpt-5-4-mini", "messages": [{"role": "user", "content": "Draft a reply to a customer asking for a refund."}]}'
```

```ts filename="examples/skip/openai.ts"
const completion = await client.chat.completions.create(
  {
    model: 'gpt-5-4-mini',
    messages: [{ role: 'user', content: 'Draft a reply to a customer asking for a refund.' }],
  },
  { headers: { 'x-proxy-archive': 'off' } }
);
```

```ts filename="examples/skip/ai-sdk.ts"
// Every request from this provider skips the archive.
const neon = createNeon({
  baseURL: process.env.PROXY_URL,
  apiKey: process.env.PROXY_KEY,
  headers: { 'x-proxy-archive': 'off' },
});
```

</CodeTabs>

The examples in `examples/` read `PROXY_URL` and `PROXY_KEY` from your shell. To run one, use Node.js:

```bash filename="Terminal"
node examples/skip/openai.ts
```

## Tag requests

Send `x-proxy-tags` with up to 10 comma-separated `key=value` pairs, such as `topic=support,env=prod`. The module stores them twice: as an object in the record, and in the row's `tags` column. That column is `jsonb` with a GIN index, so a condition like `tags @> '{"topic": "support"}'` finds the rows with that tag. The `TAG` pattern in the module sets which characters keys and values can use. A header that breaks those rules gets a `400` with the code `invalid_tags`.

This module and the [cost logs module](/guides/ai-gateway-proxy-cost-logs-traces#tag-requests) read `x-proxy-tags` in the same `key=value` format, so one set of tags works for both.

Each SDK can send the header on a single request. Each call below streams one reply through a different API:

<CodeTabs labels={["OpenAI SDK", "OpenAI Responses", "Anthropic SDK", "Google Gen AI SDK", "AI SDK"]}>

```ts filename="examples/tags/openai.ts"
const stream = await client.chat.completions.create(
  {
    model: 'gpt-5-4-mini',
    stream: true,
    messages: [{ role: 'user', content: 'Name one ocean.' }],
  },
  { headers: { 'x-proxy-tags': 'topic=sdk-demo' } }
);
```

```ts filename="examples/tags/responses.ts"
const stream = await client.responses.create(
  { model: 'gpt-5-4-mini', stream: true, input: 'Name one mountain.' },
  { headers: { 'x-proxy-tags': 'topic=sdk-demo' } }
);
```

```ts filename="examples/tags/anthropic.ts"
const stream = client.messages.stream(
  {
    model: 'claude-haiku-5-5',
    max_tokens: 200,
    messages: [{ role: 'user', content: 'Name one planet.' }],
  },
  { headers: { 'x-proxy-tags': 'topic=sdk-demo' } }
);
```

```ts filename="examples/tags/gemini.ts"
const stream = await ai.models.generateContentStream({
  model: 'gemini-3-8-flash',
  contents: 'Name one island.',
  config: { httpOptions: { headers: { 'x-proxy-tags': 'topic=sdk-demo' } } },
});
```

```ts filename="examples/tags/ai-sdk.ts"
const result = streamText({
  model: neon('claude-haiku-5-5'),
  prompt: 'Name one river.',
  headers: { 'x-proxy-tags': 'topic=sdk-demo' },
});
```

</CodeTabs>

Run all five:

```bash filename="Terminal"
for f in examples/tags/*.ts; do node "$f"; echo; done
```

Each call leaves a row with its API and stream flag. The record holds the response text that the module rebuilt from the stream:

```bash filename="Terminal"
neon psql -- -c "SELECT dialect, stream, model, preview FROM archive_records WHERE tags @> '{\"topic\": \"sdk-demo\"}' ORDER BY created_at"
```

```text filename="Output"
  dialect  | stream |      model       |      preview
-----------+--------+------------------+--------------------
 chat      | t      | gpt-5-4-mini     | Name one ocean.
 responses | t      | gpt-5-4-mini     | Name one mountain.
 anthropic | t      | claude-haiku-5-5 | Name one planet.
 gemini    | t      | gemini-3-8-flash | Name one island.
 anthropic | t      | claude-haiku-5-5 | Name one river.
(5 rows)
```

### Tag a coding agent's requests

To tag a Claude Code session, add `ANTHROPIC_CUSTOM_HEADERS` to `~/.claude/settings.json`, next to the proxy settings from the [base guide](/guides/ai-gateway-proxy-neon-functions). Claude Code then sends that header with each model request:

```json filename="~/.claude/settings.json"
{
  "apiKeyHelper": "cat ~/.neon-proxy-key",
  "env": {
    "ANTHROPIC_BASE_URL": "https://your-proxy.example.com/anthropic",
    "ANTHROPIC_CUSTOM_HEADERS": "x-proxy-tags: agent=claude-code"
  }
}
```

A short session leaves several records. Claude Code sends one request to title the session, then one for each model turn. Each set of tool results starts a new turn. Every request carries the conversation so far, so a long session stores its history again in each record:

```bash filename="Terminal"
neon psql -- -c "SELECT created_at::time(0) AS at, model, stream, output_tokens, left(preview, 40) AS prompt FROM archive_records WHERE tags @> '{\"agent\": \"claude-code\"}' ORDER BY created_at"
```

```text filename="Output"
    at    |       model       | stream | output_tokens |                  prompt
----------+-------------------+--------+---------------+------------------------------------------
 07:38:28 | claude-sonnet-5-5 | t      |            20 | <tools-used-before-summary>unreadable-to
 07:38:29 | claude-sonnet-5-5 | t      |           239 | Write primes.mjs that prints the first t
 07:38:32 | claude-sonnet-5-5 | t      |            72 | Write primes.mjs that prints the first t
(3 rows)
```

## Inspect a record

Here's the full record for the `curl` request from the steps:

```json filename="requests/2026/12/25/2d0672e4/efdcd6d9-b45f-48a0-b884-d977fff7e2ec.json"
{
  "id": "efdcd6d9-b45f-48a0-b884-d977fff7e2ec",
  "createdAt": "2026-12-25T08:05:55.798Z",
  "caller": {
    "keyId": "2d0672e4",
    "name": "alex-archive",
    "userId": "alex",
    "team": null,
    "source": "key"
  },
  "userAgent": "curl/8.14.1",
  "tags": {},
  "prompt": "Name three prime numbers.",
  "request": {
    "dialect": "chat",
    "method": "POST",
    "path": "/v1/chat/completions",
    "model": "gpt-5-4-mini",
    "stream": false,
    "body": {
      "model": "gpt-5-4-mini",
      "messages": [
        {
          "role": "user",
          "content": "Name three prime numbers."
        }
      ]
    }
  },
  "response": {
    "status": 200,
    "completed": true,
    "text": "Three prime numbers are: 2, 3, and 5.",
    "toolCalls": [],
    "finishReason": "stop"
  },
  "usage": {
    "model": "gpt-5-4-mini",
    "inputTokens": 11,
    "outputTokens": 18,
    "cacheReadTokens": 0,
    "cacheWriteTokens": 0,
    "reasoningTokens": 0,
    "imageOutputTokens": 0
  },
  "timings": {
    "firstByteMs": 1111,
    "durationMs": 1115
  }
}
```

| Field               | What it holds                                                                                                                                     |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `id`                | The `x-proxy-request-id` that the proxy returned to the caller                                                                                    |
| `caller`            | The proxy key's ID, name, user, team, and source                                                                                                  |
| `userAgent`, `tags` | The caller's `user-agent` header and its `x-proxy-tags` pairs as an object                                                                        |
| `prompt`            | The last text part of the last user message, as `promptText()` reads it                                                                           |
| `request`           | The API, method, path, model, stream flag, and the request body as the caller sent it, with any changes that other modules made before forwarding |
| `response`          | The status, whether the caller received the whole response, the rebuilt text and tool calls, the finish reason, and any error                     |
| `usage`             | Token counts from the base proxy, as the [base guide](/guides/ai-gateway-proxy-neon-functions) defines them                                       |
| `timings`           | Milliseconds from the proxy receiving the request to the first content and to the end of the response                                             |

If the caller disconnects partway through a stream, `completed` is `false`. The base proxy [keeps reading the stream](/guides/ai-gateway-proxy-neon-functions#read-token-usage) for a few seconds to find the final usage event. That's why the record's text can include output the caller never received. `usage.estimated` is `true` when the proxy had to estimate the token counts. The gateway's rejections are archived too. A request with an unknown model ID, for example, is archived with its status and the gateway's error body in `error`.

## Read records

If your organization uses [per-project permissions](/docs/manage/user-permissions#per-project-permissions), reading object contents through the Neon CLI or API needs the Editor role. [Download](/docs/storage/objects#download) has the details.

### List and download records with the Neon CLI

To find records, list the day's folders, one per proxy key. Then list the records under the key you want to check:

```bash filename="Terminal"
neon buckets object list ai-archive/requests/2026/12/25/
neon buckets object list ai-archive/requests/2026/12/25/2723b76a/ --recursive
```

To download a record, pass its key, which is the `object_key` column of its row:

```bash filename="Terminal"
neon buckets object get ai-archive/requests/2026/12/25/2723b76a/257bd0fb-7de1-4020-aa6d-833f502f2951.json --file record.json
jq '{prompt, text: .response.text, usage}' record.json
```

### Share a record with a presigned URL from the Neon API

The Neon API has a presign endpoint, which is in Beta. It returns a URL that downloads one object without a credential. Put the object key in the path, URL-encoded, and replace `<project_id>` and `<branch_id>` with your own IDs. The `.neon` file holds the project ID, and `.env.local` holds the branch ID as `NEON_BRANCH_ID`:

```bash filename="Terminal"
KEY=$(node -p 'encodeURIComponent("requests/2026/12/25/2723b76a/257bd0fb-7de1-4020-aa6d-833f502f2951.json")')
neon api "/projects/<project_id>/branches/<branch_id>/buckets/ai-archive/objects/$KEY/presign" \
  -X POST -d '{"operation": "download", "expires_in_seconds": 900}' > presign.json
curl -s "$(jq -r .url presign.json)" | jq .prompt
```

The response includes the `url`, the `method` to use, and `expires_at`. `expires_in_seconds` defaults to 900 and can go up to 7 days. The URL works until it expires, as [Presigned URLs](/docs/storage/objects#presigned-urls) describes.

### Read records with the S3 SDK

`scripts/archive.ts` does four jobs with the S3 SDK. It reads a record by request ID, signs a download URL locally, exports a dataset, and deletes one user's records. These two commands read a record and create a URL that works for 15 minutes:

```bash filename="Terminal"
node --env-file=.env.local scripts/archive.ts get efdcd6d9-b45f-48a0-b884-d977fff7e2ec
node --env-file=.env.local scripts/archive.ts url efdcd6d9-b45f-48a0-b884-d977fff7e2ec --seconds 900
```

The script signs URLs with the branch's credential. If you revoke or rotate that credential, the URLs stop working early.

## Search records in Postgres

`websearch_to_tsquery` matches words in the `search` column, so a search finds records by what was asked or answered. Add the other columns to narrow the results:

```sql
SELECT created_at, key_id, model, preview
FROM archive_records
WHERE team = 'research'
  AND tags @> '{"topic": "support"}'
  AND search @@ websearch_to_tsquery('english', 'refund or webhook')
  AND created_at > now() - interval '7 days'
ORDER BY created_at DESC;
```

This query counts each key's records and failed requests per day. It takes the key's name from `proxy_keys`:

```sql
SELECT date_trunc('day', r.created_at)::date AS day, k.name, count(*) AS records,
       count(*) FILTER (WHERE r.status >= 400) AS errors
FROM archive_records r
JOIN proxy_keys k ON k.id = r.key_id
GROUP BY 1, 2
ORDER BY 1 DESC, 3 DESC;
```

## Export an evals dataset

The `export` command writes one line per successful request in a date range. Dates are in UTC. Each line uses the prompt as `input` and the archived response as `expected`. To narrow the set, pass `--team`, `--model`, or `--tag` with a `key=value` pair:

```bash filename="Terminal"
node --env-file=.env.local scripts/archive.ts export --from 2026-12-25 --to 2026-12-25 --tag topic=support > dataset.jsonl
```

```json filename="dataset.jsonl" shouldWrap
{"name":"e5943dc0-d9b5-4fe8-babd-58f4f906671e","input":"Our webhook retries 5 times with exponential backoff starting at 2 seconds, doubling each time. How long until the last retry, in seconds?","expected":"If it retries **5 times** with exponential backoff starting at **2 seconds** and doubling each time, the wait times are:\n\n- 1st retry: 2\n- 2nd retry: 4\n- 3rd retry: 8\n- 4th retry: 16\n- 5th retry: 32\n\nTotal time until the **last retry**:\n\n**2 + 4 + 8 + 16 + 32 = 62 seconds**\n\nSo the last retry happens after **62 seconds**.","model":"gpt-5-4-mini","tags":{"topic":"support"}}
```

Each line has the `name`, `input`, and `expected` fields of the `EvalCase` type from the [evals recipe](/docs/ai-gateway/recipes/evals). To use the file, load it in place of the recipe's `cases` array. The snippet also gives each case a rubric for the LLM judge:

```ts filename="evals.ts"
import { readFileSync } from 'node:fs';

const cases: EvalCase[] = readFileSync('dataset.jsonl', 'utf8')
  .trim()
  .split('\n')
  .map((line) => ({ rubric: 'Agrees with the expected answer.', ...JSON.parse(line) }));
```

To run the recipe through the proxy, set `NEON_AI_GATEWAY_BASE_URL` to `PROXY_URL`, and set `NEON_AI_GATEWAY_TOKEN` to a proxy key that doesn't archive. That keeps the eval's own requests out of the archive. The [Export tab](#demo) shows a run on this dataset.

## Delete old records

Neon Object Storage stores [lifecycle rules](/docs/storage/s3-compatibility#known-limitations) but doesn't enforce them. So the module deletes old records with a schedule trigger instead. Each day, the `archive-retention` trigger calls `/_proxy/archive/retention`. The route lists the day folders in the bucket and deletes every object from the days before the cutoff with `DeleteObjects`. Then it deletes the rows from those days. The route works through whole day folders, so it also removes objects that never got a row.

The route accepts only calls that carry `X-Neon-Trigger-Invocation-Id`. Neon strips that header from client requests and adds it to trigger calls, as [Confirming a request came from Neon](/docs/compute/functions/triggers/overview#confirming-a-request-came-from-neon) describes. A second run on the same day finds nothing left to delete, so a retried delivery is safe.

To keep records for 90 days instead of 30, set the variable in your shell when you deploy. `neon.ts` reads it at deploy time:

```bash filename="Terminal"
ARCHIVE_RETENTION_DAYS=90 neon deploy
```

To see a run without waiting for 03:00 UTC, add a trigger that fires every minute, read the function logs, and then delete the trigger:

```bash filename="Terminal"
neon triggers create --function-slug proxy --name archive-retention-test --cron '* * * * *' --function-path /_proxy/archive/retention
neon logs query --source function --service-name neon-function/proxy --since 5m --search 'archive retention'
```

```text filename="Output"
logs
Timestamp                 Source    Service Name         Severity Text  Message
2026-12-25T08:12:02.293Z  function  neon-function/proxy  INFO           archive retention: cutoff 2026-09-26, 0 objects, 0 rows
2026-12-25T08:11:02.711Z  function  neon-function/proxy  INFO           archive retention: cutoff 2026-09-26, 6 objects, 3 rows
```

```bash filename="Terminal"
neon triggers list
neon triggers delete <trigger-id>
```

### Delete one user's records

To delete one user's records, for example when that user asks, run the script's `delete` command. It finds the user's rows, deletes their objects 1,000 keys at a time, and then deletes the rows:

```bash filename="Terminal"
node --env-file=.env.local scripts/archive.ts delete --user alex
```

The command finds objects through their rows. An object without a row stays until the retention route deletes its day folder. A delete on one branch doesn't change other branches. A branch created before the delete keeps its own copy of the records, so delete those branches too, or [reset them from their parent](/docs/guides/reset-from-parent). A reset returns their buckets to the parent's state.

## Test on a preview branch

A new branch starts with a copy of the parent's bucket objects and table rows, without copying any data up front. Under the [bucket branching](/docs/storage/buckets#bucket-branching) rules, later writes and deletes stay on the branch where they happen. The branch also [inherits the proxy function](/docs/compute/functions/deploy#functions-and-branches), with its own URL:

```bash filename="Terminal"
neon branches create --name preview/archive
neon functions list --branch preview/archive
```

Requests to the branch's proxy URL are archived in the branch's bucket and table. The parent never sees them, and the `archive-retention` trigger is inherited [disabled](/docs/compute/functions/triggers/overview#triggers-and-branching). The branch keeps its records until you enable the trigger there with `neon triggers enable`, or until you delete the branch. To check the trigger's state, run:

```bash filename="Terminal"
neon triggers list --branch preview/archive -o json | jq -c '.[] | {name, enabled, inherited}'
```

```text filename="Output"
{"name":"archive-retention","enabled":false,"inherited":true}
```

Delete the branch when you're done:

```bash filename="Terminal"
neon branches delete preview/archive
```

## Understand the size limits

- Neon Functions reject request bodies larger than 10 MiB with `413` and `request body too large` before the proxy's code runs, so those requests have no record.
- With the archive on, the proxy keeps the full response in memory until `after()` finishes. That has to fit in the function's fixed memory, which [Neon Functions runtime limits](/docs/compute/functions/reference/runtime-limits#runtime) describes.
- The upload and the insert must finish within the [15-minute `waitUntil` budget](/docs/compute/functions/reference/runtime-limits#timeouts) after the response.
- One `PutObject` request can store an object of up to 5 GiB, and the bucket's storage counts toward your [Object Storage limits](/docs/storage/overview#limits).

## Troubleshooting

<details>
<summary>413 request body too large</summary>

The request body is over 10 MiB. Neon Functions reject it before the proxy runs, so the module never sees it and can't archive it. Split the input across smaller requests.

</details>

<details>
<summary>400 x-proxy-tags must be up to 10 comma-separated key=value pairs</summary>

The `x-proxy-tags` header has more than 10 pairs, or a pair that doesn't match the module's `TAG` pattern. Examples are `support` with no value and `topic=customer support` with a space. The module rejects the request before it reaches the gateway, even when the request wouldn't be archived. The error body uses the caller's API format with the code `invalid_tags`. The Gemini format puts that code in `reason`. Write each tag as `key=value`, such as `topic=support`.

</details>

<details>
<summary>[archive] after() failed error: relation "archive_records" does not exist</summary>

You'll see this in the function logs when the branch has no archive tables, such as a branch created before you ran `archive.sql`. The object is still written to the bucket, but its row isn't, so run `neon psql -- -f archive.sql` on that branch. To read the function logs, use `neon logs query --source function --service-name neon-function/proxy`.

</details>

<details>
<summary>401 `{"error":"not a trigger call"}`</summary>

The request to `/_proxy/archive/retention` lacked `X-Neon-Trigger-Invocation-Id`. Only trigger calls send that header, so a `curl` request to the deployed route gets this error. To test the route, create a trigger that fires every minute, as shown in [Delete old records](#delete-old-records).

</details>

<details>
<summary>ERROR: HTTP 404 Not Found | /api/v2/projects/.../objects/requests/2026/.../presign</summary>

The object key has slashes that aren't encoded in the API path. Encode the key with `encodeURIComponent`, which turns `requests/2026/12/25/...` into `requests%2F2026%2F12%2F25%2F...`.

</details>

<details>
<summary>Error: no archived request &lt;request-id&gt;</summary>

`scripts/archive.ts` found no row for that request ID on the branch in `.env.local`. Check that the key or its team has the archive on, and that the request didn't send `x-proxy-archive: off`. If the record is on another branch, run `neon env pull --branch <branch>`.

</details>

## Frequently asked questions

<Faq>

<FaqItem question="Does Neon AI Gateway store my prompts?">
The [log lines](/docs/ai-gateway/logs) don't include prompt or response text. For what Databricks and each model provider may retain, and for how long, see [AI Gateway data retention](/docs/ai-gateway/data-retention). The archive in this guide is a separate copy in your own bucket. You read, search, and delete it yourself.
</FaqItem>

<FaqItem question="Does the archive slow down responses?">
The proxy streams the reply to the caller first, so the upload and the insert come after it. They run in `after()`, inside `waitUntil`, once the last byte reaches the caller.
</FaqItem>

<FaqItem question="Why doesn't a request have a record?">
Start with the key and its team. The archive is off for a key without `archive: true` and without a team in `archive_teams`. It's also off for any request that sends `x-proxy-archive: off`. A change can take 30 seconds to reach every isolate. Model lists aren't archived. Requests that skip the proxy aren't archived either, and neither are requests that Neon Functions reject before the proxy's code runs, as [Understand the size limits](#understand-the-size-limits) describes. If a write fails, the function logs show `[archive] after() failed`.
</FaqItem>

<FaqItem question="Can I remove personal data before it's archived?">
Register the [redaction and guardrails module](/guides/ai-gateway-proxy-redaction-guardrails) ahead of this one, as in `[requestLog, redaction, archive]`. It swaps the personal data it detects in a request for placeholders before the proxy forwards it. The archived request keeps those placeholders, along with the module's note in the system prompt. When the module's `restore` setting is on, the reply gets the original values back, and so does the archived reply. If `restore` is off for a key, the archived reply keeps the placeholders.
</FaqItem>

</Faq>

## Next steps

- [Run an API-compatible proxy for Neon AI Gateway on Neon Functions](/guides/ai-gateway-proxy-neon-functions): the proxy, its keys, and its hooks
- [Log per-request cost and export OpenTelemetry traces](/guides/ai-gateway-proxy-cost-logs-traces): token counts and cost per request, without the bodies
- [Evals](/docs/ai-gateway/recipes/evals): compare models on the dataset you exported
- [Schedule a function](/docs/compute/functions/triggers/schedule): change or disable the retention trigger
- [Objects](/docs/storage/objects): list, download, delete, and presign objects

<NeedHelp/>
