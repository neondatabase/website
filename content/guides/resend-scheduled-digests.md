---
title: Send scheduled digest emails with Neon Function Triggers and Resend
subtitle: Email each user a weekly summary from Lakebase Postgres on Neon with a scheduled Function Trigger and Resend Batch Sending, without duplicates on retries, and start a Resend onboarding Automation for each new user
author: rishi-raj-jain
enableTableOfContents: true
createdAt: '2026-12-04T00:00:00.000Z'
updatedOn: '2026-12-14T18:47:33.627Z'
---

In a [field experiment](https://doi.org/10.1287/msom.2022.1122) at a U.S. car wash subscription business, subscribers got two engagement emails, sent two weeks apart. Over five months, the emails cut the odds that a subscriber canceled by 26.3%. The researchers found that the emails worked as reminders and helped subscribers build a habit. A weekly digest of each user's activity can do the same for your app.

Such a digest needs each user's activity, a weekly schedule, and a way to send one email per user. In this guide, you'll build a [Neon Function](/docs/compute/functions/overview) that reads the activity from Postgres, runs on a schedule, and sends the emails with Resend. It has two routes:

- `/digest`, which a [schedule trigger](/docs/compute/functions/triggers/schedule) calls every Monday. It queries Postgres and sends up to 100 digests per request with Resend [Batch Sending](https://resend.com/docs/dashboard/emails/batch-sending).
- `/auth`, which [Managed Better Auth](/docs/auth/overview) calls after each sign-up. It adds the user to Resend [Contacts](https://resend.com/docs/dashboard/contacts/introduction) and sends a `user.created` [custom event](https://resend.com/docs/dashboard/automations/custom-events), which starts an onboarding [Automation](https://resend.com/docs/dashboard/automations/introduction).

Neon retries a failed trigger run for up to 72 hours, so a run can happen more than once. The function uses Resend [Idempotency Keys](https://resend.com/docs/dashboard/emails/idempotency-keys) and a table of sent digests, so each user gets each digest once.

## Prerequisites

- Node.js 22 or later
- A [Neon](https://console.neon.tech/signup) project in a region where [Neon Functions are available](/docs/compute/functions/overview) and [Neon CLI](/docs/cli/install) installed
- A [Resend](https://resend.com/signup) account with a [verified domain](https://resend.com/docs/dashboard/domains/introduction) and a full-access API key

## Architecture

<InlineSvg src="/docs/guides/resend-scheduled-digests-architecture.svg" title="Every Monday at 09:00 UTC, a schedule trigger calls the Neon Function, which queries the week's tasks in Postgres, sends the digests with Resend batch sending, and records each send. On each sign-up, Managed Better Auth calls the function, which adds the user to Resend Contacts and sends an event that starts the onboarding Automation." />

<Steps>

## Clone the repository

Clone the example repository and install its dependencies:

```bash
git clone https://github.com/rishi-raj-jain/resend-scheduled-digests
cd resend-scheduled-digests
npm install
```

The important dependencies are:

- `resend` to send the digests, create contacts, and send events
- `pg` to query Postgres, and `@neon/functions` for `attachDatabasePool`

Copy the environment variable file, then link the directory to your Neon project:

```bash
cp .env.example .env.local
neon link
```

The CLI adds the branch's `DATABASE_URL` to `.env.local`.

## Enable Managed Better Auth

The digests go to your app's users, which Managed Better Auth stores in the `neon_auth.user` table. If it isn't enabled on the branch yet, enable it:

```bash
neon neon-auth enable
```

## Create the database schema

Run the repository's `schema.sql` on the linked branch with [`neon psql`](/docs/cli/psql):

```bash
neon psql -- -f schema.sql
```

It creates three tables:

- `tasks` is an example of your app's data. Each task belongs to a user and has the time it was completed.
- `digest_sends` has one row per digest sent, keyed by the end of its week and the user.
- `contact_syncs` has one row per user added to Resend Contacts.

## Configure the environment variables

In `.env.local`, set your Resend API key and the digest sender, an address on your verified domain:

```bash filename=".env.local"
RESEND_API_KEY=re_your_api_key
DIGEST_FROM="Acme <digest@example.com>"
```

## Deploy the function and the trigger

The repository's [`neon.ts`](#configure-neon) declares the function and a `weekly-digest` schedule trigger that calls the function's `/digest` path every Monday at 09:00 UTC. Deploy them:

```bash
neon deploy --env .env.local
```

`neon deploy` prints the function URL, such as `https://br-example-123-digests.compute.c-2.us-east-2.aws.neon.tech/`. `neon triggers list` shows the trigger's ID and its next run.

## Create the onboarding Automation

The repository's `scripts/create-onboarding.ts` uses the Resend SDK to create the `user.created` event, a `welcome` template, and an Automation that sends the template when the event arrives. Run it:

```bash
npm run setup:onboarding
```

The script prints the Automation's ID. The template sends from `DIGEST_FROM`, so change the address and the text in the script if you want a different sender.

See [Onboarding Automation setup](#onboarding-automation-setup) for what it creates.

## Connect sign-ups to the function

Point the branch's Managed Better Auth webhook at the function's `/auth` path. Use the function URL that `neon deploy` printed, with `auth` at the end:

```bash shouldWrap
neon neon-auth config webhook update --enabled true --url https://br-example-123-digests.compute.c-2.us-east-2.aws.neon.tech/auth --enabled-events user.created
```

## Test the onboarding email

Sign up a user in your app. Resend's [test addresses](https://resend.com/docs/dashboard/emails/send-test-emails), such as `delivered+ada@resend.dev`, accept email without hurting your domain's reputation.

The user is in `contact_syncs` a few seconds later:

```bash
neon psql -- -c "SELECT user_id, contact_id FROM contact_syncs"
```

The Automation has a run for the event. Use the Automation ID that the setup script printed:

```bash shouldWrap
export RESEND_API_KEY=re_your_api_key
curl -s https://api.resend.com/automations/<automation-id>/runs \
  -H "Authorization: Bearer $RESEND_API_KEY"
```

```json
{
  "object": "list",
  "has_more": false,
  "data": [
    {
      "id": "01a23fcc-213b-7596-9c42-3d28f228a56c",
      "status": "completed",
      "started_at": "2026-12-04 06:44:32.241733+00",
      "completed_at": "2026-12-04 06:44:32.82358+00",
      "created_at": "2026-12-04 06:44:32.241733+00"
    }
  ]
}
```

The welcome email starts with the user's first name, such as `Hi Ada,`.

## Test the digest

Add a few completed tasks for your users:

```bash shouldWrap
neon psql -- -c "INSERT INTO tasks (user_id, title, completed_at) SELECT id, 'Write the launch post', now() - interval '1 day' FROM neon_auth.\"user\""
```

To see a run without waiting for Monday, set the trigger to every minute, wait for a run, and set it back. Use the trigger ID from `neon triggers list`:

```bash shouldWrap
neon triggers update <trigger-id> --cron '* * * * *'
```

Within a minute, the digests are in `digest_sends`:

```bash
neon psql -- -c "SELECT period_end, user_id, email_id FROM digest_sends ORDER BY period_end DESC"
```

Each email's subject is `Your week: 1 task completed`, and it lists the tasks. Set the trigger back before the next minute, or each run sends a new digest for the week that ends at that minute:

```bash
neon triggers update <trigger-id> --cron '0 9 * * 1'
```

If no row appears, read the function's logs with [`neon logs`](/docs/cli/logs):

```bash
neon logs query --source function --service-name neon-function/digests --since 30m
```

</Steps>

## Review the digests function

The function in `functions/digests.ts` has two routes: `/digest` for the schedule trigger and `/auth` for Managed Better Auth. This section explains their main parts.

### Trigger request validation

<InlineSvg src="/docs/guides/resend-scheduled-digests-trigger.svg" title="The weekly-digest schedule trigger calls /digest every Monday at 09:00 UTC with the X-Neon-Trigger-Invocation-Id header, which clients cannot set. A call without it gets 401. A run that fails returns 500, and Neon retries it for up to 72 hours." />

```ts filename="functions/digests.ts"
// The schedule trigger calls this route. Neon strips client-set X-Neon-* headers,
// so this header shows the call came from Neon's trigger system.
async function handleSchedule(request: Request): Promise<Response> {
  if (!request.headers.get('x-neon-trigger-invocation-id')) {
    return Response.json({ error: 'Not a trigger call' }, { status: 401 });
  }
  const { data } = (await request.json()) as { data: { scheduled_at: string } };

  try {
    const sent = await sendDigests(new Date(data.scheduled_at));
    return Response.json({ sent });
  } catch (error) {
    console.error(error);
    // A non-2xx response makes Neon retry the run.
    return Response.json({ error: String(error) }, { status: 500 });
  }
}
```

Anyone can call a function URL, but Neon removes `X-Neon-*` headers that clients set, so the `X-Neon-Trigger-Invocation-Id` header shows that the call came from the trigger. Without it, the function returns `401`. When the run fails, the function returns `500`, and Neon retries the run for up to 72 hours.

### Weekly digest query

<InlineSvg src="/docs/guides/resend-scheduled-digests-query.svg" title="The run uses scheduled_at as the end of the week and goes back seven days. The query returns each user with a task completed in that window who has no digest_sends row for that week, so a retried run covers the same week and skips users who already got their digest." />

```ts filename="functions/digests.ts"
// Every retry of a run has the same scheduled_at, so it covers the same week and builds the same emails.
const periodStart = new Date(periodEnd.getTime() - 7 * 24 * 60 * 60 * 1000);
const { rows } = await pool.query<DigestRow>(
  `SELECT u.id, u.email, u.name, array_agg(t.title ORDER BY t.completed_at) AS titles
   FROM neon_auth."user" u
   JOIN tasks t ON t.user_id = u.id
   WHERE t.completed_at >= $1 AND t.completed_at < $2
     AND NOT EXISTS (SELECT 1 FROM digest_sends d WHERE d.period_end = $2 AND d.user_id = u.id)
   GROUP BY u.id
   ORDER BY u.id`,
  [periodStart, periodEnd]
);
```

The run's `scheduled_at` sets the end of the week, so a retried run covers the same week. The query returns each user who completed a task that week and has no digest for it yet.

### Batch sending with idempotency keys

<InlineSvg src="/docs/guides/resend-scheduled-digests-batch.svg" title="The users are split into batches of up to 100. Each batch is one Resend batch request with an idempotency key made of the week and a hash of the recipients, and each sent digest is recorded in digest_sends. A retry within 24 hours reuses the key and Resend does not send again; after that, the users in digest_sends are skipped." />

```ts filename="functions/digests.ts"
// The key names the week and the recipients, so a retry of the same batch reuses it.
const recipients = crypto.createHash('sha256').update(batch.map((row) => row.id).join(',')).digest('hex');
const idempotencyKey = `weekly-digest/${periodEnd.toISOString()}/${recipients}`;

const { data, error } = await resend.batch.send(
  batch.map((row) => ({
    from: process.env.DIGEST_FROM!,
    to: row.email,
    subject: `Your week: ${row.titles.length} ${row.titles.length === 1 ? 'task' : 'tasks'} completed`,
    html: `<p>Hi ${escapeHtml(row.name ?? 'there')},</p><p>Here's what you completed this week:</p><ul>${row.titles
      .map((title) => `<li>${escapeHtml(title)}</li>`)
      .join('')}</ul>`,
    text: `Hi ${row.name ?? 'there'},\n\nHere's what you completed this week:\n${row.titles.map((title) => `- ${title}`).join('\n')}`,
  })),
  { idempotencyKey }
);
if (error) throw new Error(`Resend batch failed: ${error.message}`);

// Record each send, so a retry after Resend forgets the key (24 hours) skips these users.
await pool.query(
  `INSERT INTO digest_sends (period_end, user_id, email_id)
   SELECT $1, * FROM unnest($2::uuid[], $3::text[])
   ON CONFLICT DO NOTHING`,
  [periodEnd, batch.map((row) => row.id), data.data.map((email) => email.id)]
);
sent += batch.length;
```

`resend.batch.send` sends up to 100 emails per request. Each batch has an idempotency key made of the week and a hash of its recipients, so a retried run builds the same batches with the same keys:

- Within 24 hours, Resend returns the original response for a batch it already sent, without sending it again.
- Resend keeps a key for 24 hours, and Neon retries for up to 72. After a batch is sent, its users are in `digest_sends`, and the query leaves them out of every later retry.

If a run fails before it records a batch, such as when the function times out, the retry sends the same batch with the same key, and Resend doesn't send it twice.

### Contact sync and onboarding event

<InlineSvg src="/docs/guides/resend-scheduled-digests-contacts.svg" title="After a sign-up, Managed Better Auth sends a user.created webhook to /auth. The function verifies it, creates the Resend contact, sends the user.created event with the first name, which starts the Automation, and records the user in contact_syncs." />

```ts filename="functions/digests.ts"
const firstName = user.name?.split(' ')[0] ?? '';
// Creating a contact for an email that already has one returns the existing contact.
const contact = await resend.contacts.create({ email: user.email, firstName });
if (contact.error) return Response.json({ error: contact.error.message }, { status: 500 });

// The event starts every enabled Automation whose trigger is user.created. The idempotency key
// names the user, so a retried webhook can't start a second onboarding run.
const sentEvent = await resend.events.send(
  { event: 'user.created', contactId: contact.data.id, payload: { firstName } },
  { headers: { 'Idempotency-Key': `user-created/${user.id}` } }
);
if (sentEvent.error) return Response.json({ error: sentEvent.error.message }, { status: 500 });
```

Managed Better Auth calls `/auth` with a `user.created` [webhook](/docs/auth/guides/webhooks) after each sign-up. `functions/verify-webhook.js`, the [Node.js example](/docs/auth/guides/webhooks#nodejs-example) from the webhooks reference, verifies its signature. The function then adds the user to Resend Contacts and sends the `user.created` event with the user's first name. Creating a contact for an email that already has one returns the existing contact. The event has an `Idempotency-Key` header named after the user, so if Managed Better Auth retries the webhook, Resend doesn't start a second onboarding run. After a sync, `contact_syncs` skips the user on any later delivery.

### Onboarding Automation setup

<InlineSvg src="/docs/guides/resend-scheduled-digests-automation.svg" title="npm run setup:onboarding creates the user.created event, a published welcome template, and an Automation. The Automation starts on each user.created event and sends the welcome template with NAME set to the event's firstName." />

```ts filename="scripts/create-onboarding.ts"
// When a user.created event arrives, send the welcome template with the event's firstName.
const automation = check(
  await resend.automations.create({
    name: 'Onboarding',
    status: 'enabled',
    steps: [
      { key: 'start', type: 'trigger', config: { eventName: 'user.created' } },
      {
        key: 'welcome',
        type: 'send_email',
        config: { template: { id: 'welcome', variables: { NAME: { var: 'event.firstName' } } } },
      },
    ],
    connections: [{ from: 'start', to: 'welcome' }],
  }),
  'Creating the Automation'
);
```

The trigger step starts the Automation when a `user.created` event arrives, and the `welcome` step fills the template's `NAME` variable with the event's `firstName`. An Automation can only send a published template, so the script publishes `welcome` before it creates the Automation. To add more emails, such as a follow-up three days later, add [delay](https://resend.com/docs/dashboard/automations/delay) and send email steps in the Resend editor.

### Configure Neon

<InlineSvg src="/docs/guides/resend-scheduled-digests-neon-ts.svg" title="neon.ts declares the digests function, with RESEND_API_KEY and DIGEST_FROM from .env.local, and the weekly-digest schedule trigger, which calls the function's /digest path every Monday at 09:00 UTC. Neon injects DATABASE_URL." />

```ts filename="neon.ts"
import { defineConfig } from '@neon/config/v1';

export default defineConfig({
  functions: {
    digests: {
      name: 'Digests',
      source: './functions/digests.ts',
      env: {
        RESEND_API_KEY: { value: process.env.RESEND_API_KEY, required: true },
        DIGEST_FROM: { value: process.env.DIGEST_FROM, required: true },
      },
    },
  },
  triggers: {
    'weekly-digest': {
      type: 'schedule',
      function: 'digests',
      cron: '0 9 * * 1',
      functionPath: '/digest',
    },
  },
});
```

- `functions` declares the function and its Resend environment variables.
- `triggers` declares the `weekly-digest` schedule trigger, which calls the `/digest` path every Monday at 09:00 UTC. Cron expressions are five fields, always in UTC. See the [cron reference](/docs/compute/functions/triggers/schedule#cron-reference).

## Query digest data

Count the digests sent each week:

```sql
SELECT period_end, count(*) AS digests
FROM digest_sends
GROUP BY period_end
ORDER BY period_end DESC;
```

Find the users who completed tasks last week but didn't get a digest, such as users who signed up after the run:

```sql
SELECT DISTINCT u.email
FROM tasks t
JOIN neon_auth."user" u ON u.id = t.user_id
WHERE t.completed_at > now() - interval '7 days'
  AND NOT EXISTS (
    SELECT 1 FROM digest_sends d
    WHERE d.user_id = u.id AND d.period_end > now() - interval '7 days'
  );
```

If you store Resend webhook events in the same database, as in [Store Resend webhook events in Lakebase Postgres](/docs/guides/resend-webhooks), join `digest_sends.email_id` with `resend_wh_emails.email_id` to see which digests bounced.

## Test changes on a Neon branch

A child branch inherits its parent's triggers disabled, so creating a branch doesn't send digests twice. You enable the trigger on the branch to test it.

<Steps>

## Create a branch

```bash
neon branches create --name preview/digests
neon checkout preview/digests
```

The branch starts with a copy of the tables and the Managed Better Auth users. These users have the same email addresses as in production, so the branch's digests and onboarding emails reach those people. Test on a branch whose users have [test addresses](https://resend.com/docs/dashboard/emails/send-test-emails), or delete the other users on the branch first.

## Deploy the branch function

```bash
neon deploy --env .env.local
```

The branch has its own function URL. Its Managed Better Auth settings are a copy of the parent's, so point its webhook at the branch's function with the command from [Connect sign-ups to the function](#connect-sign-ups-to-the-function).

## Run the trigger on the branch

Set the branch's copy of the trigger to every minute and enable it. Editing an inherited trigger makes a copy on the branch, so the parent's trigger doesn't change. On the branch, `neon triggers list` shows the trigger's ID:

```bash shouldWrap
neon triggers list
neon triggers update <trigger-id> --cron '* * * * *'
neon triggers enable <trigger-id>
```

After a run, the branch's `digest_sends` has the new rows, and the parent's doesn't. Disable the trigger when you're done:

```bash
neon triggers disable <trigger-id>
```

## Clean up the branch resources

Switch back to your production branch and delete the test branch, which also deletes its function, trigger, and tables. If your production branch has another name, such as `production`, use it in place of `main`:

```bash
neon checkout main
neon branches delete preview/digests
```

</Steps>

## Production considerations

- **Rate limits:** By default, Resend allows each team 10 API requests per second. Each batch is one request for up to 100 emails, so a run with 10,000 users makes 100 requests. If a request returns `429`, the run fails and Neon retries it, and users who already got their digest are skipped.
- **Run time:** A function run has a [time limit](/docs/compute/functions/reference/runtime-limits). For a large user base, process a slice of users per run. For example, run the trigger more often, and have each run pick up users who don't have a digest for the week yet.
- **Unsubscribes:** Let users opt out of a recurring email. You can add an unsubscribe link and track their choice in your own table. Then exclude them in your digest query. Gmail and Yahoo require bulk senders (those sending more than 5,000 emails a day to their domains) to offer one-click unsubscribe. You can do this by setting a `List-Unsubscribe` header with the URL to your unsubscribe page, and a `List-Unsubscribe-Post: List-Unsubscribe=One-Click` header on the emails you send with `resend.batch.send`. See [Add unsubscribe to transactional emails](https://resend.com/docs/dashboard/emails/add-unsubscribe-to-transactional-emails).
- **Changed emails:** The function adds a contact only when a user signs up. Managed Better Auth has no webhook event for later changes, so update the contact when your app changes a user's email.

<NeedHelp/>
