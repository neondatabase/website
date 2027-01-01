---
title: Build an AI support inbox with Resend and Neon
subtitle: Receive support email with Resend, store each thread in Lakebase Postgres and its attachments in Object Storage, and reply in the same thread with an answer from Neon AI Gateway
author: rishi-raj-jain
enableTableOfContents: true
createdAt: '2026-12-03T00:00:00.000Z'
updatedOn: '2026-12-22T18:39:21.597Z'
---

In Freshworks' [Customer Service Benchmark Report 2025](https://www.freshworks.com/assets/resources/Customer-Service-Benchmark-Report-2025.pdf), AI agents handled about half of incoming questions without a human. An agent that is able to answer from your product facts and the thread's history can reply in seconds and leave the rest to your team.

Such an agent needs an address to receive email on and a way to know whenever an email arrives. [Resend Receiving](https://resend.com/docs/dashboard/receiving/introduction) gives your account a receiving address and sends an `email.received` webhook for each email. In this guide, you'll receive that webhook in a [Neon Function](/docs/compute/functions/overview) that:

- Stores each thread in Lakebase Postgres
- Saves the attachments in [Object Storage](/docs/storage/overview)
- Writes the answer with [Neon AI Gateway](/docs/ai-gateway/overview) and replies in the same thread

## Prerequisites

- Node.js 22 or later
- A [Neon](https://console.neon.tech/signup) project in a region where [Neon Functions are available](/docs/compute/functions/overview) and [Neon CLI](/docs/cli/install) installed
- A [Resend](https://resend.com/signup) account with a [verified domain](https://resend.com/docs/dashboard/domains/introduction) to send replies from, and a full-access API key

## Architecture

<InlineSvg src="/docs/guides/resend-ai-support-inbox-architecture.svg" title="A person emails the Resend receiving address. Resend sends an email.received webhook to the Neon Function, which fetches the email, stores it in its thread in Postgres, saves the attachments in Object Storage, writes an answer with Neon AI Gateway, and sends the reply through Resend in the same thread. The email.sent webhook then gives the function the reply's Message-ID." />

The agent uses two addresses:

- It **receives** email on your Resend receiving address, such as `support@abc123.resend.app`.
- It **sends** replies from your verified domain, such as `support@example.com`, with `Reply-To` set to the receiving address, so the person's next email goes back to the agent.

<Steps>

## Clone the repository

Clone the example repository and install its dependencies:

```bash
git clone https://github.com/rishi-raj-jain/resend-ai-support-inbox
cd resend-ai-support-inbox
npm install
```

The important dependencies are:

- `aws4fetch` to sign Object Storage requests
- `@neon/ai-sdk-provider` and `ai` to call Neon AI Gateway
- `resend` to verify the webhooks, fetch received emails, and send the replies
- `pg` to query Postgres, and `@neon/functions` for `waitUntil` and `attachDatabasePool`

Copy the environment variable file, then link the directory to your Neon project:

```bash
cp .env.example .env.local
neon link
```

The CLI adds the branch's `DATABASE_URL` to `.env.local`.

## Retrieve the receiving address

In Resend, open [**Emails**](https://resend.com/emails) and select the **Receiving** tab. Click the three dots menu and select **Receiving address** to see your `<id>.resend.app` domain. Any address on it receives email, such as `support@abc123.resend.app`. To receive on your own domain instead, see [Custom receiving domains](https://resend.com/docs/dashboard/receiving/custom-domains).

## Create the database schema

Run the repository's `schema.sql` on the linked branch with [`neon psql`](/docs/cli/psql):

```bash
neon psql -- -f schema.sql
```

It creates three tables:

- `threads` has one row per email thread, keyed by the Message-ID of the email that started it.
- `messages` has one row per received email, keyed by its Resend email ID, and one per reply. `message_id` is the email's Message-ID header, which later emails in the thread refer to.
- `attachments` has the Object Storage key of each attachment and the contents of small text files.

## Configure the environment variables

In `.env.local`, set your Resend API key, the receiving address, and the sender for replies:

```bash filename=".env.local"
RESEND_API_KEY=re_your_api_key
SUPPORT_ADDRESS=support@abc123.resend.app
SUPPORT_FROM="Acme Support <support@example.com>"
```

`SUPPORT_FROM` must be an address on your verified domain.

## Deploy and register the webhook

The repository's [`neon.ts`](#configure-neon) declares the function, the `support-attachments` bucket, and Neon AI Gateway. Deploy them, then print the function URL:

```bash
neon deploy --env .env.local
neon functions get supportinbox
```

Create a Resend webhook for the function URL, subscribed to `email.received` and `email.sent`:

```bash shouldWrap
export RESEND_API_KEY=re_your_api_key
curl -s https://api.resend.com/webhooks \
  -H "Authorization: Bearer $RESEND_API_KEY" \
  -H 'Content-Type: application/json' \
  -d '{"endpoint": "<function-url>", "events": ["email.received", "email.sent"]}'
```

The response has the webhook's `id` and `signing_secret`. Add the signing secret to `.env.local`:

```bash filename=".env.local"
RESEND_WEBHOOK_SECRET=whsec_your_signing_secret
```

Deploy again so the function has it:

```bash
neon deploy --env .env.local
```

Wait a minute before you send a test email. Until then, requests can reach the previous deployment.

## Test the agent end to end

From your own email account, send a question to the receiving address with a small CSV attached, such as which plan fits a team of 8. After a few seconds, you'd get an answer in the same email thread. If you reply to it, the agent reads the whole thread before it answers again.

The thread is in Postgres:

```bash
neon psql -- -c "SELECT direction, status, from_email, left(body, 60) AS body FROM messages ORDER BY created_at"
```

```text
 direction |  status  |       from_email        |                             body
-----------+----------+-------------------------+--------------------------------------------------------------
 inbound   | answered | ada@example.com         | Hi, we are 8 people and need about 10 projects. Our current
 outbound  | sent     | support@example.com     | Hi, for 8 people and about 10 projects, the Team plan is the
 inbound   | answered | ada@example.com         | Thanks. If we grow to 12 people next quarter, what would tha
 outbound  | sent     | support@example.com     | For 12 people the Team plan would be $12 per user per month,
```

The attachments are in the bucket:

```bash
neon buckets object list support-attachments --recursive
```

If no reply arrives, check the email's `status` and `error` in `messages`, and read the function's logs with [`neon logs`](/docs/cli/logs):

```bash
neon logs query --source function --service-name neon-function/supportinbox --since 30m
```

If there's no row in `messages`, check the webhook's deliveries. List the webhook's latest events with the `id` from its create response, then the delivery attempts for one event:

```bash shouldWrap
curl -s "https://api.resend.com/webhooks/<webhook-id>/events?limit=5" -H "Authorization: Bearer $RESEND_API_KEY"
curl -s https://api.resend.com/webhooks/<webhook-id>/events/<event-id>/attempts -H "Authorization: Bearer $RESEND_API_KEY"
```

Each attempt has the `http_status_code` and the `response` body that the function returned:

- A `401` with `Invalid webhook signature` means `RESEND_WEBHOOK_SECRET` belongs to a different webhook.
- A `500` with `RESEND_WEBHOOK_SECRET is not set` means the request reached the previous deployment.
- A `502` means the function couldn't fetch the email from Resend. Resend retries the delivery.

</Steps>

## Review the support inbox function

The function in `functions/support-inbox.ts` handles both Resend webhooks. This section explains its main parts.

### Webhook signature verification

<InlineSvg src="/docs/guides/resend-ai-support-inbox-verify.svg" title="Resend sends the webhook with svix headers. The Neon Function verifies the signature over the raw body: a valid request is handled, any other request gets 401." />

```ts filename="functions/support-inbox.ts"
const payload = await request.text();
let event;
try {
  event = resend.webhooks.verify({
    payload,
    headers: {
      id: request.headers.get('svix-id') ?? '',
      timestamp: request.headers.get('svix-timestamp') ?? '',
      signature: request.headers.get('svix-signature') ?? '',
    },
    webhookSecret: secret,
  });
} catch {
  return Response.json({ error: 'Invalid webhook signature' }, { status: 401 });
}
```

The function verifies the raw body before parsing it, because the signature covers the exact bytes. `resend.webhooks.verify` checks the `svix-id`, `svix-timestamp`, and `svix-signature` headers, which Resend sets on each [webhook](https://resend.com/docs/webhooks/verify-webhooks-requests).

### Thread matching

<InlineSvg src="/docs/guides/resend-ai-support-inbox-thread.svg" title="The function fetches the email body and headers from Resend, looks up the In-Reply-To and References Message-IDs in the messages table, and either joins the existing thread or starts a new one." />

```ts filename="functions/support-inbox.ts"
// The webhook has no body or headers, so fetch them. A non-2xx response makes Resend retry.
const { data: email, error } = await resend.emails.receiving.get(event.data.email_id);
if (error) return Response.json({ error: error.message }, { status: 502 });

const sender = bareAddress(email.from);
const references = (email.headers?.['references'] ?? '').split(/\s+/).filter(Boolean);
const inReplyTo = email.headers?.['in-reply-to'];
// A reply joins the thread of the message it answers. Any other email starts a new thread.
const parentIds = inReplyTo ? [...references, inReplyTo] : references;
const { rows: parents } = await pool.query<{ thread_id: string }>(
  'SELECT thread_id FROM messages WHERE message_id = ANY($1) LIMIT 1',
  [parentIds]
);
const threadId = parents[0]?.thread_id ?? email.message_id;
```

The `email.received` webhook doesn't include the email's body or headers, so the function fetches them with `resend.emails.receiving.get`. A reply lists earlier Message-IDs in its `In-Reply-To` and `References` headers, and the function looks them up in `messages` to find the thread. An email that matches no message starts a new thread.

### Idempotency and background processing

<InlineSvg src="/docs/guides/resend-ai-support-inbox-once.svg" title="Resend can deliver the same webhook more than once. The insert uses the Resend email ID as the primary key, so only the first delivery adds a row. That delivery returns 200 and answers in the background with waitUntil; a retry adds no row and gets no second answer." />

```ts filename="functions/support-inbox.ts"
const { rowCount } = await pool.query(
  `INSERT INTO messages (id, thread_id, direction, message_id, from_email, subject, body, status)
   VALUES ($1, $2, 'inbound', $3, $4, $5, $6, $7)
   ON CONFLICT (id) DO NOTHING`,
  [email.id, threadId, email.message_id, sender, email.subject, email.text ?? '', skipped ? 'skipped' : 'received']
);

// A retry of a delivery that was already stored inserts no row, so each email gets one answer.
if (rowCount === 1 && !skipped) {
  waitUntil(
    answer(email, threadId, references).catch(async (error: unknown) => {
      console.error(error);
      await pool.query(`UPDATE messages SET status = 'failed', error = $2 WHERE id = $1`, [email.id, String(error)]);
    })
  );
}
```

The Resend email ID is the primary key of `messages`, so a retry of the same webhook adds no row and gets no second answer. Email from the agent's own address and automatic replies, such as out-of-office messages, are stored as `skipped`.

A model call can take several seconds, so [`waitUntil`](/docs/compute/functions/reference/runtime-limits#timeouts) runs `answer()` after the function returns `200`. If `answer()` fails, the email's `status` is set to `failed`, with the reason in `error`.

### Attachment storage

<InlineSvg src="/docs/guides/resend-ai-support-inbox-attachments.svg" title="The function downloads each attachment from its Resend download URL, replaces path separators in the file name, uploads it to the support-attachments bucket, and keeps the contents of text files up to 20 KB in Postgres for the model." />

```ts filename="functions/support-inbox.ts"
// File names come from the sender, so replace path separators before building the key.
const filename = (attachment.filename ?? attachment.id).replace(/[/\\]/g, '_');
const key = `${email.id}/${attachment.id}-${filename}`;
const upload = await s3.fetch(objectUrl(key), {
  method: 'PUT',
  body: bytes,
  headers: { 'Content-Type': attachment.content_type },
});
if (!upload.ok) throw new Error(`Object Storage PUT ${key} returned ${upload.status}`);
```

`saveAttachments()` downloads each attachment from its `download_url`, which expires after an hour, and uploads it to the bucket. The file name comes from the sender, so the function replaces `/` and `\` in it. The function also stores the contents of text files up to 20 KB, such as CSV or JSON, so the model can read them.

### Response generation with Neon AI Gateway

<InlineSvg src="/docs/guides/resend-ai-support-inbox-answer.svg" title="The thread from Postgres, with received emails as user messages and replies as assistant messages, plus the INSTRUCTIONS with your product facts, goes to gpt-5-4-mini through Neon AI Gateway, which returns a plain-text answer. No model API key is needed." />

```ts filename="functions/support-inbox.ts"
const { text } = await generateText({
  model: neon('gpt-5-4-mini'),
  system: `${INSTRUCTIONS}\n\nYou are answering an email. Reply in plain text, without a subject line. Sign the email as Acme Support.`,
  messages,
});
```

`answer()` sends the thread to `gpt-5-4-mini` through Neon AI Gateway, with received emails as `user` messages and replies as `assistant` messages. The `neon` provider reads the Neon AI Gateway credentials that Neon injects, so you don't need a model API key. Any model in the [Neon AI Gateway catalog](/docs/ai-gateway/models) works in place of `gpt-5-4-mini`.

`INSTRUCTIONS`, at the top of the file, describes the product and tells the model to answer only from those facts. Change it to describe your product.

### Reply threading

<InlineSvg src="/docs/guides/resend-ai-support-inbox-reply.svg" title="The function sends the reply through Resend from your verified domain, with Reply-To set to the receiving address and In-Reply-To and References set to the email it answers, plus an idempotency key. The email client shows it in the same thread, and the person's next email goes to the receiving address." />

```ts filename="functions/support-inbox.ts"
const { error } = await resend.emails.send(
  {
    from: process.env.SUPPORT_FROM!,
    to: bareAddress(email.from),
    replyTo: process.env.SUPPORT_ADDRESS!,
    subject,
    text,
    headers: {
      'In-Reply-To': email.message_id,
      References: [...references, email.message_id].join(' '),
    },
    tags: [{ name: 'support_reply', value: email.id }],
  },
  // If this send is retried within 24 hours, Resend returns the first result instead of sending again.
  { idempotencyKey: `support-reply/${email.id}` }
);
if (error) throw new Error(`Resend send failed: ${error.message}`);
```

The reply sets `In-Reply-To` to the email's Message-ID and adds it to `References`, so email clients show it in the same thread. `replyTo` is the receiving address, so the person's next email goes back to the agent. See [Reply to receiving emails](https://resend.com/docs/dashboard/receiving/reply-to-emails).

The [idempotency key](https://resend.com/docs/dashboard/emails/idempotency-keys) makes Resend send the reply once, even if `answer()` runs again for the same email.

### Message-ID tracking

<InlineSvg src="/docs/guides/resend-ai-support-inbox-message-id.svg" title="Resend sets the Message-ID of each reply. The email.sent webhook, with the support_reply tag, carries it to the function, which saves it on the reply row in Postgres. When the person answers, their In-Reply-To matches that ID and the email joins the same thread." />

```ts filename="functions/support-inbox.ts"
// Resend sets the Message-ID of each email it sends, so store the ID of each reply when it's sent.
// The person's next email refers to that ID in its In-Reply-To and References headers.
if (event.type === 'email.sent') {
  const inboundId = event.data.tags?.support_reply;
  if (inboundId) {
    await pool.query(`UPDATE messages SET message_id = $2 WHERE id = $1`, [`reply-${inboundId}`, event.data.message_id]);
  }
  return new Response(null, { status: 200 });
}
```

Resend sets its own Message-ID on each email it sends, so the function can't choose the reply's Message-ID. Each reply has a `support_reply` tag, and when its `email.sent` event arrives, the function saves the Message-ID on the reply's row. When the person answers the reply, their email refers to that ID, and the function finds the thread.

### Configure Neon

<InlineSvg src="/docs/guides/resend-ai-support-inbox-neon-ts.svg" title="neon.ts declares the supportinbox function, the support-attachments bucket, and Neon AI Gateway. On deploy, Neon creates them and injects DATABASE_URL, the bucket credentials, and the AI Gateway token into the function." />

```ts filename="neon.ts"
import { defineConfig } from '@neon/config/v1';

export default defineConfig({
  aiGateway: true,
  buckets: {
    'support-attachments': {},
  },
  functions: {
    supportinbox: {
      name: 'Support inbox',
      source: './functions/support-inbox.ts',
      env: {
        RESEND_API_KEY: { value: process.env.RESEND_API_KEY, required: true },
        RESEND_WEBHOOK_SECRET: { value: process.env.RESEND_WEBHOOK_SECRET, required: false },
        SUPPORT_ADDRESS: { value: process.env.SUPPORT_ADDRESS, required: true },
        SUPPORT_FROM: { value: process.env.SUPPORT_FROM, required: true },
      },
    },
  },
});
```

- `aiGateway: true` turns on Neon AI Gateway.
- `buckets` creates a private bucket for the attachments.
- Neon gives the function the AI Gateway and bucket credentials, and `DATABASE_URL`, as [environment variables](/docs/compute/functions/environment-variables).
- `RESEND_WEBHOOK_SECRET` isn't required on the first deploy. You create the webhook after that deploy, because the webhook needs the function URL. Until you add the secret, the function returns `500`.

## Test changes on a Neon branch

Each Neon branch has its own database, bucket, and function URL, so you can change the instructions or the code without touching production threads.

<Steps>

## Create a branch

Create a branch and switch to it. The CLI pulls the branch's `DATABASE_URL` into `.env.local`:

```bash
neon branches create --name preview/support-inbox
neon checkout preview/support-inbox
```

The branch starts with a copy of the tables and their rows.

## Configure a branch receiving address

Resend sends every event in your account to every webhook that subscribes to it, so the branch function also receives the email sent to production. Give the branch a different receiving address, so that only the branch answers it. In `.env.local`, comment out the production `SUPPORT_ADDRESS` and add the branch address:

```bash filename=".env.local"
# SUPPORT_ADDRESS=support@abc123.resend.app
SUPPORT_ADDRESS=support-preview@abc123.resend.app
```

The production function ignores email to this address, and the branch function ignores email to the production address.

## Deploy the branch function

The branch has its own function URL, so it needs its own webhook and signing secret. Deploy to the branch, then print the branch's function URL:

```bash
neon deploy --env .env.local
neon functions get supportinbox
```

Create a webhook for this URL with the `curl` command from [Deploy and register the webhook](#deploy-and-register-the-webhook). In `.env.local`, comment out the production `RESEND_WEBHOOK_SECRET` and add the branch webhook's signing secret:

```bash filename=".env.local"
# RESEND_WEBHOOK_SECRET=whsec_your_signing_secret
RESEND_WEBHOOK_SECRET=whsec_your_branch_signing_secret
```

Deploy again so the branch function has it:

```bash
neon deploy --env .env.local
```

## Test the branch function

Wait a minute after the deploy, then email `support-preview@<id>.resend.app`. The thread appears in the branch's tables, not in production.

## Clean up the branch resources

Delete the branch webhook with the `id` from its response:

```bash shouldWrap
curl -s -X DELETE https://api.resend.com/webhooks/<webhook-id> \
  -H "Authorization: Bearer $RESEND_API_KEY"
```

Then switch back to your production branch and delete the test branch, which also deletes its tables and bucket. If your production branch has another name, such as `production`, use it in place of `main`:

```bash
neon checkout main
neon branches delete preview/support-inbox
```

Before you deploy to production again, delete the branch values of `SUPPORT_ADDRESS` and `RESEND_WEBHOOK_SECRET` in `.env.local`, and uncomment the production values.

</Steps>

## Production considerations

- **Untrusted input:** Anyone who knows the address can email the agent, and an email can contain instructions meant for the model. Keep the instructions narrow, and don't give the agent tools that change data or email other addresses without a review step.
- **Attachments:** The function passes the contents of text attachments up to 20 KB to the model, and only the name and type of other attachments. Every attachment is saved in the bucket either way.
- **HTML-only email:** The function stores the plain-text part of each email. An email with only an HTML part is stored with an empty body, so check `html` in the `resend.emails.receiving.get` response if your senders use HTML-only email.
- **Review before sending:** To have a person approve each answer, store the generated text with a `draft` status instead of sending it, and send it from your own tool after review.

<NeedHelp/>
