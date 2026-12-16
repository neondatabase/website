---
title: Build an AgentPhone voice agent with Neon Functions and AI Gateway
subtitle: Answer each AgentPhone call turn with a Neon Function, stream the reply one sentence at a time from Neon AI Gateway, and keep notes from every call in Lakebase Postgres on Neon so the agent remembers callers
author: rishi-raj-jain
enableTableOfContents: true
createdAt: '2026-12-16T00:00:00.000Z'
updatedOn: '2026-12-16T09:28:22.471Z'
---

[Universals and cultural variation in turn-taking in conversation](https://pmc.ncbi.nlm.nih.gov/articles/PMC2705608/), a 2009 study of conversations in 10 languages, found that people started answering a question 208 milliseconds after it ended, on average, and that a "yes" came faster than a "no". That's the pace a voice agent is measured against. If it waits for its whole reply before speaking, it can sound unsure even when it's right, and callers also notice when they have to explain the same problem twice.

[AgentPhone](https://agentphone.ai) sends each caller turn to your webhook as text and starts speaking your reply as soon as its first line arrives.

In this guide, a [Neon Function](/docs/compute/functions/overview) answers each AgentPhone call turn for a plumbing company with a reply streamed from [Neon AI Gateway](/docs/ai-gateway/overview), while Lakebase Postgres on Neon keeps notes from every call so the agent remembers callers.

## Prerequisites

- Node.js 22 or later
- A [Neon](https://console.neon.tech/signup) account with [AI Gateway prepaid credits](/docs/ai-gateway/prepaid-credits), which you can buy on any plan
- The [Neon CLI](/docs/cli/install), signed in with `neon login`
- An [AgentPhone](https://agentphone.ai) account, its API key, and a phone number to call the agent on

## Architecture

<InlineSvg src="/docs/guides/agentphone-voice-agent-neon-functions-architecture.svg" title="A caller speaks to AgentPhone, which sends each turn as text to the voiceagent Neon Function. The voiceagent Neon Function streams a reply from Neon AI Gateway, returns it one sentence per line, and AgentPhone speaks each line as it arrives. It reads the caller's notes from Postgres and saves each turn there. After the caller hangs up, AgentPhone sends agent.call_ended with the full transcript, and the Neon Function saves the call and a summary from AI Gateway." />

AgentPhone handles the phone side, answering the call, turning speech into text, and reading the reply aloud. One Neon Function, `voiceagent`, runs everything else next to the database, answering each turn while the caller waits. When the call ends, it saves the transcript and a summary that becomes the notes for the caller's next call.

<Steps>

## Clone the repository

Clone the example repository and install its dependencies:

```bash filename="Terminal"
git clone https://github.com/rishi-raj-jain/agentphone-voice-agent
cd agentphone-voice-agent
npm install
```

The Neon Function uses these packages:

- `agentphone` to verify the webhook signatures
- `ai` and `@neon/ai-sdk-provider` to stream replies and write summaries through Neon AI Gateway
- `pg` to query Postgres, and `@neon/functions` for `waitUntil` and `attachDatabasePool`

Start by copying the environment variable file, then create a Neon project in a region where [Neon Functions are available](/docs/compute/functions/overview), and link the directory to it using the project ID from the output:

```bash filename="Terminal"
cp .env.example .env.local
neon projects create --name agentphone-voice-agent \
  --region-id aws-us-east-2
neon link --project-id <project-id>
```

The CLI adds `DATABASE_URL`, `NEON_BRANCH_ID`, and `NEON_FUNCTION_HOST_SUFFIX` to your `.env.local` file. Set `AGENTPHONE_API_KEY` in the same file to your AgentPhone API key.

## Create the database schema

Run `schema.sql` on the linked branch with [`neon psql`](/docs/cli/psql):

```bash filename="Terminal"
npm run db:schema
```

- `calls` stores one row per call, including the full transcript and a `summary` the agent reads as notes on the caller's next call.
- `turns` stores one row per caller turn, including the reply, the time to the first spoken sentence, and whether the caller talked over the reply.

## Create the agent

An agent with `voiceMode` set to `webhook` sends each caller turn to your webhook. `beginMessage` is the greeting AgentPhone speaks when a call connects:

```bash filename="Terminal"
source .env.local
curl -s https://api.agentphone.ai/v1/agents \
  -H "Authorization: Bearer $AGENTPHONE_API_KEY" \
  -H 'Content-Type: application/json' \
  -d '{
    "name": "Fixwell Plumbing",
    "voiceMode": "webhook",
    "beginMessage": "Thanks for calling Fixwell Plumbing. How can I help?"
  }'
```

In `.env.local`, set `AGENTPHONE_AGENT_ID` to the `id` from the response.

## Register the webhook and deploy

The Neon Function's URL is `https://<NEON_BRANCH_ID>-voiceagent<NEON_FUNCTION_HOST_SUFFIX>`, so you can register it with AgentPhone before the first deploy. Create a webhook for the agent:

```bash filename="Terminal"
source .env.local
URL="https://${NEON_BRANCH_ID}-voiceagent${NEON_FUNCTION_HOST_SUFFIX}"
curl -s \
  "https://api.agentphone.ai/v1/agents/$AGENTPHONE_AGENT_ID/webhook" \
  -H "Authorization: Bearer $AGENTPHONE_API_KEY" \
  -H 'Content-Type: application/json' \
  -d @- <<EOF
{ "url": "$URL" }
EOF
```

This agent's events go to its own webhook, while your other agents continue to use the project's webhook. Set `AGENTPHONE_WEBHOOK_SECRET` in `.env.local` to the `secret` from the response, then deploy the Neon Function and AI Gateway:

```bash filename="Terminal"
npm run deploy
```

The output lists the Neon Function URL under **Function URLs**.

## Call the agent

To find the `id` of the number you want the agent to answer, list your AgentPhone numbers:

```bash filename="Terminal"
curl -s https://api.agentphone.ai/v1/numbers \
  -H "Authorization: Bearer $AGENTPHONE_API_KEY"
```

Attach that number to the agent:

```bash filename="Terminal"
curl -s \
  "https://api.agentphone.ai/v1/agents/$AGENTPHONE_AGENT_ID/numbers" \
  -H "Authorization: Bearer $AGENTPHONE_API_KEY" \
  -H 'Content-Type: application/json' \
  -d '{"numberId": "<number-id>"}'
```

Call the number, describe a problem such as a leaking sink, and agree on a time. While you talk, you can see each turn appear in `turns`. Open a SQL shell with `neon psql` and run:

```sql filename="SQL"
SELECT caller_text, reply, first_chunk_ms, interrupted
FROM turns
ORDER BY id;
```

In testing, one call saved these turns:

| caller_text                                                                                          | reply                                                                                          | first_chunk_ms | interrupted |
| ---------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- | -------------- | ----------- |
| This is Sam Rivera. My kitchen sink is leaking under the cabinet.                                    | Thanks, Sam. We'll have someone call you back to confirm a repair visit.                       | 917            | f           |
| This is Sam Rivera. My kitchen sink is leaking under the cabinet. Can someone come tomorrow morning? | Yes, we can send someone tomorrow morning. A plumber will call back to confirm the exact time. | 833            | f           |
| Yes. Nine AM.                                                                                        |                                                                                                |                | t           |
| Yes. Nine AM works. Thank you.                                                                       |                                                                                                |                | t           |
| Bye.                                                                                                 | Goodbye.                                                                                       | 766            | f           |

The caller interrupted the third and fourth turns, so AgentPhone sent them again as the caller kept talking, with a longer transcript each time.

The call has a summary a few seconds after you hang up:

```sql filename="SQL"
SELECT caller, round(duration_seconds) AS secs, summary
FROM calls
ORDER BY ended_at DESC
LIMIT 1;
```

| caller | secs | summary                                                                                                                                                                                                             |
| ------ | ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| web    | 35   | Caller Sam Rivera reported a leaking kitchen sink under the cabinet and requested service tomorrow morning. Appointment was tentatively agreed for 9:00 AM, with a plumber to call back and confirm the exact time. |

A call from a phone has the caller's number in `caller`. In this output, a browser call made with the [AgentPhone Web SDK](https://www.npmjs.com/package/agentphone-web-sdk) has `web`.

When you call again from the same number and ask when the plumber is coming, the agent answers from its notes. In testing, it said: "You asked for tomorrow morning at 9:00 AM, and someone will call you back to confirm the visit."

</Steps>

## Review the voice agent Neon Function

The [voice agent Neon Function](https://github.com/rishi-raj-jain/agentphone-voice-agent/blob/main/functions/voice-agent.ts) is the only code that runs on Neon, and this section walks through the parts of it that make a phone call feel right.

### Verify and route each webhook

```ts {7,10,25-26,28,31}
export default {
  async fetch(request: Request): Promise<Response> {
    if (request.method !== 'POST') {
      return new Response('Use POST', { status: 405 });
    }

    const rawBody = await request.text();
    let event: WebhookEvent;
    try {
      event = constructEvent(
        rawBody,
        request.headers.get('x-webhook-signature') ?? '',
        process.env.AGENTPHONE_WEBHOOK_SECRET!,
        request.headers.get('x-webhook-timestamp') ?? ''
      );
    } catch (error) {
      if (error instanceof WebhookVerificationError) {
        return new Response('Invalid signature', { status: 401 });
      }
      throw error;
    }

    if (event.event === 'agent.message' && event.channel === 'voice') {
      // AgentPhone can send an empty transcript as the call ends.
      if (!(event.data as VoiceData).transcript?.trim()) {
        return Response.json({ text: '' });
      }
      return answerTurn(event);
    }
    if (event.event === 'agent.call_ended') {
      await saveCall(event.data as unknown as CallEndedData);
    }
    return new Response(null, { status: 200 });
  },
};
```

`constructEvent()` checks the `X-Webhook-Signature` header against an HMAC-SHA256 of the timestamp and the raw body, rejects deliveries more than 5 minutes old, and then parses the event. The Neon Function reads the body as text first, because the signature covers the exact bytes.

Voice turns get an NDJSON answer, and `agent.call_ended` saves the call. Every other event gets a `200` and nothing else back. Because AgentPhone can send a turn with an empty transcript when a call is ending, the Neon Function answers it without calling the model.

### Read the caller's notes

```ts {4-7}
// Notes from the caller's last three calls, newest first.
async function callerNotes(caller: string): Promise<string> {
  const { rows } = await pool.query<{ summary: string; ended_at: Date }>(
    `SELECT summary, ended_at FROM calls
     WHERE caller = $1 AND summary IS NOT NULL
     ORDER BY ended_at DESC
     LIMIT 3`,
    [caller]
  );
  return rows
    .map(
      (row) => `- ${row.ended_at.toISOString().slice(0, 10)}: ${row.summary}`
    )
    .join('\n');
}
```

At the start of each turn, the Neon Function reads the summaries of the caller's last three calls, keyed by phone number. It includes them in the system prompt as notes, along with the instructions to answer questions about an earlier call from the notes, including any time the caller asked for. Because the agent can't book anything itself, it says that a person will call back to confirm.

### Rebuild the conversation

```ts {3,10-12,16-18}
const notes = await callerNotes(from);
const messages: ModelMessage[] = (
  (event.recentHistory ?? []) as HistoryItem[]
).map((item) => ({
  role: item.direction === 'inbound' ? 'user' : 'assistant',
  content: item.content,
}));
// recentHistory may not include the current turn yet, so add it.
const last = messages.at(-1);
if (last?.role !== 'user' || last.content !== transcript) {
  messages.push({ role: 'user', content: transcript });
}

const result = streamText({
  model,
  system: notes
    ? `${INSTRUCTIONS}\n\nNotes from this caller's earlier calls:\n${notes}`
    : INSTRUCTIONS,
  messages,
  abortSignal: abort.signal,
});
```

AgentPhone sends the earlier turns of the call in `recentHistory`. The Neon Function turns them into chat messages and adds the current transcript when the history doesn't include it yet.

### Stream one sentence at a time

```ts {4,7,13}
let buffer = '';
for await (const delta of result.textStream) {
  buffer += delta;
  const sentences = buffer.split(/(?<=[.!?])\s+/);
  buffer = sentences.pop() ?? '';
  for (const sentence of sentences) {
    send({ text: sentence, interim: true });
    firstChunkMs ??= Date.now() - started;
    reply += `${sentence} `;
  }
}
// The final chunk has no `interim` flag, which ends the turn.
send({ text: buffer.trim() });
firstChunkMs ??= Date.now() - started;
reply += buffer;
```

The reply streams from AI Gateway, and each finished sentence goes out as an NDJSON line with `"interim": true`. AgentPhone starts speaking it while the model writes the next one. The last line has no `interim` flag, which ends the turn. In testing, the median time to the first sentence came to about 740 milliseconds across browser and phone calls.

### Handle interruptions

<InlineSvg src="/docs/guides/agentphone-voice-agent-neon-functions-interruption.svg" title="The caller says 'Yes. Nine AM.' and the Neon Function starts reply 1. The caller keeps talking, so AgentPhone closes the stream, and the turn record marks reply 1 as interrupted. AgentPhone sends a new turn with the longer transcript, the Neon Function streams reply 2, and the caller hears it in full." />

When the caller starts talking over the reply, AgentPhone closes the stream and sends a new turn with the longer transcript. `cancel()` then aborts the model request, and the turn is saved with `interrupted` set to `true`:

```ts {11,14,16-18} collapse={6-10}
  await pool.query(
    `INSERT INTO turns (call_id, caller_text, reply,
                        first_chunk_ms, total_ms, interrupted)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [
      callId,
      transcript,
      reply.trim(),
      firstChunkMs,
      Date.now() - started,
      abort.signal.aborted,
    ]
  );
  if (!abort.signal.aborted) controller.close();
},
cancel() {
  abort.abort();
},
```

### Save notes after each call

```ts {26,38-39} collapse={28-35}
// Writes short notes for the next call when AgentPhone sends no summary.
async function summarize(callId: string, transcript: TranscriptTurn[]) {
  const { text } = await generateText({
    model,
    system:
      'Summarize this phone call in one or two sentences for the next ' +
      'agent. Include what the caller wanted, any times, names, or ' +
      'addresses they gave, and what was agreed.',
    prompt: transcript
      .map((turn) => `${turn.role}: ${turn.content}`)
      .join('\n'),
  });
  await pool.query('UPDATE calls SET summary = $2 WHERE call_id = $1', [
    callId,
    text.trim(),
  ]);
}

async function saveCall(data: CallEndedData) {
  const caller = data.direction === 'outbound' ? data.to : data.from;
  // A retry carries the same callId, so it inserts nothing.
  const { rowCount } = await pool.query(
    `INSERT INTO calls (call_id, caller, direction, started_at, ended_at,
                        duration_seconds, transcript, summary)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     ON CONFLICT (call_id) DO NOTHING`,
    [
      data.callId,
      caller,
      data.direction,
      data.startedAt ?? null,
      data.endedAt,
      data.durationSeconds ?? null,
      JSON.stringify(data.transcript),
      data.summary ?? null,
    ]
  );
  if (rowCount && !data.summary && data.transcript.length > 0) {
    waitUntil(summarize(data.callId, data.transcript));
  }
}
```

When the Neon Function doesn't return a 2xx, AgentPhone retries `agent.call_ended` with the same `callId`, so each call row is keyed by `callId` and a retry adds no row. If AgentPhone sent no `summary`, `summarize()` asks the model for one inside [`waitUntil`](/docs/compute/functions/reference/runtime-limits), so the Neon Function returns `200` without waiting for it.

### Configure Neon

[`neon.ts`](/docs/reference/neon-ts) declares everything the agent uses on the branch:

```ts filename="neon.ts" {4,10-13}
import { defineConfig } from '@neon/config/v1';

export default defineConfig({
  aiGateway: true,
  functions: {
    voiceagent: {
      name: 'AgentPhone voice agent',
      source: './functions/voice-agent.ts',
      env: {
        AGENTPHONE_WEBHOOK_SECRET: {
          value: process.env.AGENTPHONE_WEBHOOK_SECRET,
          required: true,
        },
      },
    },
  },
});
```

`aiGateway: true` turns on AI Gateway and injects its credentials into the Neon Function, and it also receives `DATABASE_URL`, as [Environment variables](/docs/compute/functions/environment-variables) explains. If you leave `AGENTPHONE_WEBHOOK_SECRET` unset in `.env.local`, `neon deploy` fails.

## Production considerations

- AgentPhone waits 30 seconds for a voice reply by default, and if the Neon Function calls slower tools, you can change that with `timeout` (5 to 120 seconds) on the agent webhook.
- When you want to transfer a call to a person, give the agent a `transferNumber` and return `{"action": "transfer"}` from a turn, as described in [Voice webhook responses](https://docs.agentphone.ai/documentation/guides/webhooks#voice-webhook-responses).
- `waitUntil` keeps the Neon Function running for up to 15 minutes after the response, giving you enough time for a summary. If the summary fails, `summary` stays empty and the agent has no notes from that call.
- To keep each call's recording and search past calls, see [Build a searchable AgentPhone call archive with Neon Object Storage and Lakebase Search](/guides/agentphone-searchable-call-archive-neon-object-storage).

<NeedHelp/>
