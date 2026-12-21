---
title: Store Mailtrap webhook events in Lakebase Postgres on Neon
subtitle: Receive Mailtrap delivery, bounce, spam, and unsubscribe events in a Neon Function and write them to Lakebase Postgres on Neon
summary: >-
  How to receive Mailtrap email sending webhooks in a Neon Function, verify the
  Mailtrap-Signature header (an HMAC-SHA256 of the raw body), and store each
  event in Lakebase Postgres on Neon, keyed by event_id so repeat deliveries
  add no rows. Includes the Mailtrap API calls that create and delete the
  webhook, SQL to find addresses to stop emailing and to count outcomes per
  email category, and shows how to test on a Neon branch with its own
  function URL and webhook.
enableTableOfContents: true
updatedOn: '2026-12-18T20:38:47.300Z'
---

[Mailtrap](https://mailtrap.io) sends a [webhook](https://docs.mailtrap.io/general/webhooks) for each outcome of the emails you send. The outcomes include delivered, bounced, soft bounced, reported as spam, unsubscribed, opened, clicked, suspended, and rejected. To stop emailing addresses that bounce or mark your email as spam, your app needs those outcomes next to its own users.

In this guide, you'll receive the webhooks in a [Neon Function](/docs/compute/functions/overview) and write each event to Lakebase Postgres. The function runs on the same branch as the database it writes to. A test branch gets its own function URL and its own copy of the table.

## Architecture

<InlineSvg src="/docs/guides/mailtrap-webhooks-flow.svg" title="Mailtrap sends a POST request with up to 500 events and a Mailtrap-Signature header to the mailtrapevents Neon Function, which checks the signature and inserts the batch into the mailtrap_events table in Postgres. A repeated event_id adds no row, and Mailtrap retries any other response than 200 every 5 minutes, up to 35 times. To test on a branch, a second webhook points at the branch's function, and Mailtrap sends each event to both webhooks, so the branch and main each store it." />

## Before you start

You need:

- Node.js 22 or later
- A [Neon](https://console.neon.tech/signup) project in a region where [Neon Functions are available](/docs/compute/functions/overview), and the [Neon CLI](/docs/cli/install) installed
- A Mailtrap account with a [verified sending domain](https://docs.mailtrap.io/general/sending-domain) and an [API token](https://docs.mailtrap.io/general/api-tokens) with Admin access to the account

For a Mailtrap account in the EU region, use `https://eu.mailtrap.io` in place of `https://mailtrap.io` and `send.api.eu.mailtrap.io` in place of `send.api.mailtrap.io` in the API calls below. Mailtrap rejects a token sent to the other region.

<Steps>

## Set up the project

Create a directory and install the dependencies:

```bash
mkdir mailtrap-webhooks && cd mailtrap-webhooks
npm init -y
npm install pg @neon/functions @neon/config
npm install -D @types/pg
```

Link the directory to your Neon project:

```bash
neon link
```

The CLI pulls the branch's `DATABASE_URL` into `.env.local`.

Read your Mailtrap API token into `MAILTRAP_API_TOKEN` for the setup commands. The function doesn't use it. `read -s` doesn't show the token as you paste it, and the token doesn't end up in your shell history:

```bash
read -rs MAILTRAP_API_TOKEN && export MAILTRAP_API_TOKEN
```

## Create the table

Save this as `schema.sql`:

```sql filename="schema.sql"
CREATE TABLE mailtrap_events (
  event_id       text PRIMARY KEY,
  event          text NOT NULL,
  email          text NOT NULL,
  message_id     text NOT NULL,
  sending_stream text,
  category       text,
  event_time     timestamptz NOT NULL,
  payload        jsonb NOT NULL,
  received_at    timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX mailtrap_events_email_idx ON mailtrap_events (email, event_time DESC);
```

Run it on the linked branch with [`neon psql`](/docs/cli/psql):

```bash
neon psql -- -f schema.sql
```

Each Mailtrap event has a unique `event_id`. You use `event_id` as the primary key. When Mailtrap sends an event again, the repeat inserts nothing. `category` is the [category](https://docs.mailtrap.io/email-live-sending/analytics/categories) you set on the email, so you can count outcomes per email type, and `payload` keeps the full event.

## Write the function

Create `functions/mailtrap-events.ts`:

```ts filename="functions/mailtrap-events.ts" shouldWrap
import crypto from 'node:crypto';
import { attachDatabasePool } from '@neon/functions';
import { Pool } from 'pg';

// Create the pool once at module scope so it's reused across requests.
const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 5 });
attachDatabasePool(pool);

// Mailtrap signs the raw body with HMAC-SHA256 and sends the hex digest in Mailtrap-Signature.
function isValidSignature(rawBody: string, signature: string | null, secret: string): boolean {
  if (!signature) return false;
  const expected = Buffer.from(crypto.createHmac('sha256', secret).update(rawBody).digest('hex'));
  const received = Buffer.from(signature);
  // Compare byte lengths: timingSafeEqual throws when the buffers differ in length.
  return received.length === expected.length && crypto.timingSafeEqual(received, expected);
}

export default {
  async fetch(request: Request): Promise<Response> {
    if (request.method !== 'POST') return new Response('Use POST', { status: 405 });

    const secret = process.env.MAILTRAP_WEBHOOK_SECRET;
    if (!secret) return Response.json({ error: 'MAILTRAP_WEBHOOK_SECRET is not set' }, { status: 500 });

    const rawBody = await request.text();
    if (!isValidSignature(rawBody, request.headers.get('mailtrap-signature'), secret)) {
      return Response.json({ error: 'Invalid webhook signature' }, { status: 401 });
    }

    // One request holds a batch of up to 500 events. Insert them in one statement.
    // event_id is the primary key, so an event that Mailtrap sends again adds no row.
    await pool.query(
      `INSERT INTO mailtrap_events
         (event_id, event, email, message_id, sending_stream, category, event_time, payload)
       SELECT e->>'event_id', e->>'event', e->>'email', e->>'message_id',
              e->>'sending_stream', e->>'category', to_timestamp((e->>'timestamp')::bigint), e
       FROM jsonb_array_elements($1::jsonb->'events') AS e
       ON CONFLICT (event_id) DO NOTHING`,
      [rawBody]
    );

    return new Response(null, { status: 200 });
  },
};
```

The function checks the signature before it parses the body, because the signature covers the raw bytes Mailtrap sent. Mailtrap computes an HMAC-SHA256 of the raw body with the webhook's signing secret and sends the hex digest in the `Mailtrap-Signature` header. The function compares the two in constant time.

Mailtrap collects events and sends them every 30 seconds, up to 500 in one request, in an `events` array. The function inserts the whole array in one statement with `jsonb_array_elements`.

If the insert fails, the function returns an error. Mailtrap [retries](https://docs.mailtrap.io/general/webhooks#retry-schedule-and-batches) the batch every 5 minutes, up to 35 attempts, and waits 30 seconds for each response. After the last failed attempt, it pauses the webhook and emails you.

## Declare the function

Create [`neon.ts`](/docs/reference/neon-ts):

```ts filename="neon.ts"
import { defineConfig } from '@neon/config/v1';

export default defineConfig({
  functions: {
    mailtrapevents: {
      name: 'Mailtrap events',
      source: './functions/mailtrap-events.ts',
      env: {
        MAILTRAP_WEBHOOK_SECRET: { value: process.env.MAILTRAP_WEBHOOK_SECRET, required: false },
      },
    },
  },
});
```

Neon injects `DATABASE_URL` for you. See [Environment variables](/docs/compute/functions/environment-variables).

`MAILTRAP_WEBHOOK_SECRET` is optional because the webhook, and its secret, need the function URL from the first deploy. Until it's set, the function returns `500`.

## Deploy and create the webhook

Deploy the function:

```bash
neon deploy --env .env.local
```

The output lists the function URL under **Function URLs**. To create the webhook, you need your Mailtrap account ID and the ID of your sending domain:

```bash shouldWrap
curl -s https://mailtrap.io/api/accounts \
  -H "Authorization: Bearer $MAILTRAP_API_TOKEN"
curl -s https://mailtrap.io/api/accounts/<account-id>/sending_domains \
  -H "Authorization: Bearer $MAILTRAP_API_TOKEN" | jq '.data[] | {id, domain_name}'
```

Create a webhook for the function URL with the [Webhooks API](https://docs.mailtrap.io/developers/email-sending/webhooks/create-a-webhook), subscribed to every email sending event:

```bash shouldWrap
curl -s https://mailtrap.io/api/webhooks \
  -H "Authorization: Bearer $MAILTRAP_API_TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{
    "webhook": {
      "url": "https://<function-url>/",
      "webhook_type": "email_sending",
      "sending_stream": "transactional",
      "domain_id": <domain-id>,
      "payload_format": "json",
      "event_types": ["delivery", "soft_bounce", "bounce", "suspension", "unsubscribe", "open", "spam_complaint", "click", "reject"]
    }
  }'
```

The webhook receives the events of emails you send on the transactional stream from that domain. Leave out `domain_id` to receive the events of every domain. For emails you send on the bulk stream, create a second webhook with `"sending_stream": "bulk"`.

The response has the webhook's ID in `data.id` and its secret in `data.signing_secret`. The API returns the secret only in this response, so add it to `.env.local` right away, and keep the ID for the later steps. You can also copy the secret later from the webhook's details in the Mailtrap app:

```bash filename=".env.local"
MAILTRAP_WEBHOOK_SECRET=your_signing_secret
```

Deploy again so the function has the secret:

```bash
neon deploy --env .env.local
```

Wait a few minutes before you send a test email. Until then, requests can reach the previous deployment, which returns `500`, and Mailtrap sends those events again 5 minutes later.

## Send a test email

Send an email to an address you own through the [Email API](https://docs.mailtrap.io/email-live-sending/setup/api-integration), from an address on your verified domain:

```bash shouldWrap
curl -s https://send.api.mailtrap.io/api/send \
  -H "Authorization: Bearer $MAILTRAP_API_TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{
    "from": {"email": "hello@mail.example.com", "name": "Acme"},
    "to": [{"email": "you@example.com"}],
    "subject": "Webhook test",
    "text": "Testing the Mailtrap webhook.",
    "category": "Webhook test"
  }'
```

About 20 seconds later, the `delivery` event is in Postgres:

```bash
neon psql -- -c "SELECT event, email, category, event_time FROM mailtrap_events ORDER BY received_at DESC LIMIT 5"
```

```text
  event   |      email      |   category   |       event_time
----------+-----------------+--------------+------------------------
 delivery | you@example.com | Webhook test | 2026-12-16 11:14:33+00
```

If no row appears, check the webhook:

```bash shouldWrap
curl -s https://mailtrap.io/api/webhooks/<webhook-id> \
  -H "Authorization: Bearer $MAILTRAP_API_TOKEN"
```

- `"active": false` means Mailtrap paused the webhook after its last failed attempt. Fix the cause, then turn it back on with a `PATCH` request to the same URL and the body `{"webhook": {"active": true}}`.
- A `401` with `Invalid webhook signature` means `MAILTRAP_WEBHOOK_SECRET` belongs to a different webhook.
- A `500` with `MAILTRAP_WEBHOOK_SECRET is not set` means the request reached the previous deployment.

The function logs are available with the Neon CLI:

```bash
neon logs query --source function --service-name neon-function/mailtrapevents --since 30m
```

</Steps>

## Query the events

Mailtrap adds an address to its [suppression list](https://docs.mailtrap.io/general/suppressions-list) after a hard bounce, a spam complaint, or an unsubscribe. Each later email to that address gets a `reject` event. Find those addresses, for example to ask the users for a new address:

```sql
SELECT DISTINCT ON (email) email, event, payload->>'response' AS response, event_time
FROM mailtrap_events
WHERE event IN ('bounce', 'spam', 'unsubscribe')
ORDER BY email, event_time DESC;
```

The `event` values in the payload differ from the `event_types` names in the API request: a spam complaint is `spam`, and a soft bounce is `soft bounce`.

Count outcomes per category over the last week. If you send [Managed Better Auth emails through Mailtrap](/docs/guides/mailtrap) with a category for each email type, this shows whether sign-in codes reach your users:

```sql
SELECT category,
       count(*) FILTER (WHERE event = 'delivery')    AS delivered,
       count(*) FILTER (WHERE event = 'soft bounce') AS soft_bounced,
       count(*) FILTER (WHERE event = 'bounce')      AS bounced,
       count(*) FILTER (WHERE event = 'spam')        AS spam
FROM mailtrap_events
WHERE event_time > now() - interval '7 days'
GROUP BY category
ORDER BY delivered DESC;
```

If your users sign in with Managed Better Auth, join the events with `neon_auth.user` to see which users' emails bounce:

```sql
SELECT u.id, u.email, e.payload->>'response' AS response, e.event_time
FROM mailtrap_events e
JOIN neon_auth.user u ON u.email = e.email
WHERE e.event = 'bounce'
ORDER BY e.event_time DESC;
```

## Test on a branch

Each Neon branch has its own database and its own function URL, so you can test changes without touching production data. The branch gets its own Mailtrap webhook.

<Steps>

The branch's webhook gets a new secret that replaces the production one in `.env.local`, so save a copy of your production `.env.local` first, and keep the copy out of Git. Then create a branch and switch to it:

```bash
cp .env.local .env.local.backup
echo .env.local.backup >> .gitignore
neon branches create --name preview/mailtrap-webhooks --no-secrets
neon checkout preview/mailtrap-webhooks
```

The branch starts with a copy of the table and its rows.

---

Deploy to the branch:

```bash
neon deploy --env .env.local
```

Create a webhook for the branch's function URL with the same request as in [Deploy and create the webhook](#deploy-and-create-the-webhook). Set `MAILTRAP_WEBHOOK_SECRET` in `.env.local` to the new webhook's secret, and deploy again:

```bash
neon deploy --env .env.local
```

---

Wait a few minutes, then send a test email. The `delivery` event is in the branch's table:

```bash
neon psql -- -c "SELECT event, email, category FROM mailtrap_events ORDER BY received_at DESC LIMIT 5"
```

Mailtrap sends each event to every webhook for its domain and stream, so production stores the event too, through its own webhook.

---

When you're done, delete the branch's webhook with its ID. Then switch back to your production branch, restore your production `.env.local`, and delete the test branch, which also deletes its copy of the table. If your production branch has another name, such as `production`, use it in place of `main`:

```bash shouldWrap
curl -s -X DELETE https://mailtrap.io/api/webhooks/<webhook-id> \
  -H "Authorization: Bearer $MAILTRAP_API_TOKEN"
neon checkout main
cp .env.local.backup .env.local
neon branches delete preview/mailtrap-webhooks
```

</Steps>

<NeedHelp/>
