---
title: Store Resend webhook events in Lakebase Postgres on Neon
subtitle: Deploy Resend's webhook ingester with its Neon route to keep every delivery, bounce, complaint, and inbound email in Lakebase Postgres on Neon
summary: >-
  How to store Resend webhook events in Lakebase Postgres on Neon with the
  open-source Resend webhook ingester: create its tables with neon psql, deploy
  it to Vercel with its /neon route, create the Resend webhook with the API, and
  test delivered, bounced, complained, and received emails. Includes SQL to find
  addresses to stop emailing and to count outcomes per day, and shows how to
  test on a Neon branch with a Vercel preview deployment.
enableTableOfContents: true
updatedOn: '2026-12-14T18:47:33.627Z'
---

To stop emailing addresses that bounce or mark your email as spam, your app needs to know which addresses they are. [Resend](https://resend.com) sends a [webhook](https://resend.com/docs/webhooks/introduction) for each of these outcomes, and for each email that is sent, delivered, or received.

The [Resend webhook ingester](https://github.com/resend/resend-webhooks-ingester) is an open-source Next.js app that verifies each webhook and writes it to your database. Its `/neon` route writes to Lakebase Postgres on Neon with the [Neon serverless driver](/docs/serverless/serverless-driver) over HTTP, which the ingester's README recommends for serverless hosts such as Vercel. With the events in Postgres, you can join email outcomes with your own users.

## Before you start

You need:

- A [Neon](https://console.neon.tech/signup) project and [Neon CLI](/docs/cli/install) installed
- A [Resend](https://resend.com/signup) account with a [verified domain](https://resend.com/docs/dashboard/domains/introduction) and a full-access API key, which can create webhooks
- A [Vercel](https://vercel.com/signup) account and [Vercel CLI](https://vercel.com/docs/cli) installed. The ingester also runs on Railway, Render, or Docker. See its [README](https://github.com/resend/resend-webhooks-ingester#deployment).

<Steps>

## Clone the ingester

Clone the repository:

```bash
git clone https://github.com/resend/resend-webhooks-ingester.git
cd resend-webhooks-ingester
```

Link the directory to your Neon project:

```bash
neon link
```

The CLI pulls the branch's `DATABASE_URL` into `.env.local`.

## Create the tables

Run the repository's Postgres schema on the linked branch with [`neon psql`](/docs/cli/psql):

```bash
neon psql -- -f schemas/postgresql.sql
```

It creates three tables:

| Table                | Stores                                                                                                                  |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `resend_wh_emails`   | Email events, from `email.sent` to `email.received`, with the sender, recipients, subject, and bounce and click details |
| `resend_wh_contacts` | Contact events: `contact.created`, `contact.updated`, and `contact.deleted`                                             |
| `resend_wh_domains`  | Domain events: `domain.created`, `domain.updated`, and `domain.deleted`, with the domain's status and DNS records       |

Each Resend webhook delivery has a unique `svix-id` header, which the ingester stores in a `UNIQUE` column. When Resend [retries](https://resend.com/docs/webhooks/retries-and-replays) a delivery, the repeat inserts nothing.

## Deploy to Vercel

Create a Vercel project, add your database's connection string as `NEON_DATABASE_URL`, and deploy:

```bash
vercel link
vercel env add NEON_DATABASE_URL production --value "$(neon connection-string)" --yes
vercel deploy --prod
```

`neon connection-string` prints the connection string for your project's default branch. `vercel deploy --prod` prints the production URL, which receives webhooks at `/neon`. Until you add the webhook's signing secret in the next step, the route returns `500`.

## Create the webhook

Create the webhook with the Resend API. Replace `<production-url>` with your production URL:

```bash shouldWrap
export RESEND_API_KEY=re_your_api_key
curl -s https://api.resend.com/webhooks \
  -H "Authorization: Bearer $RESEND_API_KEY" \
  -H 'Content-Type: application/json' \
  -d '{
    "endpoint": "https://<production-url>/neon",
    "events": [
      "email.sent", "email.delivered", "email.delivery_delayed", "email.complained",
      "email.bounced", "email.opened", "email.clicked", "email.failed",
      "email.scheduled", "email.suppressed", "email.received",
      "contact.created", "contact.updated", "contact.deleted",
      "domain.created", "domain.updated", "domain.deleted"
    ]
  }'
```

The response has the webhook's `id` and `signing_secret`:

```json
{
  "object": "webhook",
  "id": "4dd369bc-aa82-4ff3-97de-514ae3000ee0",
  "signing_secret": "whsec_xxxxxxxxxx"
}
```

Add the signing secret to Vercel as `RESEND_WEBHOOK_SECRET`, and deploy again so the ingester has it:

```bash shouldWrap
vercel env add RESEND_WEBHOOK_SECRET production --value whsec_your_signing_secret --yes
vercel deploy --prod
```

The `events` list has every event type the ingester stores. For any other type, the ingester returns `400`, and Resend retries the delivery. Resend disables an endpoint that keeps failing.

## Send test emails

Resend's [test addresses](https://resend.com/docs/dashboard/emails/send-test-emails) produce each outcome without hurting your domain's reputation. Send one email to each with a [batch request](https://resend.com/docs/api-reference/emails/send-batch-emails), from an address on your verified domain:

```bash shouldWrap
curl -s https://api.resend.com/emails/batch \
  -H "Authorization: Bearer $RESEND_API_KEY" \
  -H 'Content-Type: application/json' \
  -d '[
    {"from": "Acme <hello@mail.example.com>", "to": "delivered@resend.dev", "subject": "Webhook test", "text": "Testing the webhook ingester."},
    {"from": "Acme <hello@mail.example.com>", "to": "bounced@resend.dev", "subject": "Webhook test", "text": "Testing the webhook ingester."},
    {"from": "Acme <hello@mail.example.com>", "to": "complained@resend.dev", "subject": "Webhook test", "text": "Testing the webhook ingester."}
  ]'
```

About 20 seconds later, the events are in Postgres:

```bash
neon psql -- -c "SELECT event_type, to_addresses, bounce_type FROM resend_wh_emails ORDER BY event_created_at"
```

```text
    event_type    |      to_addresses       | bounce_type
------------------+-------------------------+-------------
 email.sent       | {delivered@resend.dev}  |
 email.sent       | {bounced@resend.dev}    |
 email.delivered  | {delivered@resend.dev}  |
 email.bounced    | {bounced@resend.dev}    | Permanent
 email.sent       | {complained@resend.dev} |
 email.complained | {complained@resend.dev} |
 email.delivered  | {complained@resend.dev} |
```

To test `email.received`, send an email to any address on your account's `<id>.resend.app` receiving domain. Resend doesn't return this domain from its API, so find it on the Resend [Emails](https://resend.com/emails) page, under **Receiving**. You can also [receive on your own domain](https://resend.com/docs/dashboard/receiving/custom-domains). The ingester stores the sender, recipients, and subject of each received email. To fetch its body and attachments, see [Get email content](https://resend.com/docs/dashboard/receiving/get-email-content).

</Steps>

## Query the events

Resend sends a separate event for each recipient, so `to_addresses` holds one address for delivery, bounce, and complaint events. Find the addresses to stop emailing: hard bounces, spam complaints, and addresses Resend suppressed:

```sql
SELECT DISTINCT ON (address) address, event_type, event_created_at
FROM resend_wh_emails, unnest(to_addresses) AS address
WHERE event_type IN ('email.complained', 'email.suppressed')
   OR (event_type = 'email.bounced' AND bounce_type = 'Permanent')
ORDER BY address, event_created_at DESC;
```

Count outcomes per day:

```sql
SELECT date_trunc('day', event_created_at) AS day,
       count(*) FILTER (WHERE event_type = 'email.sent')       AS sent,
       count(*) FILTER (WHERE event_type = 'email.delivered')  AS delivered,
       count(*) FILTER (WHERE event_type = 'email.bounced')    AS bounced,
       count(*) FILTER (WHERE event_type = 'email.complained') AS complained
FROM resend_wh_emails
GROUP BY 1
ORDER BY 1 DESC;
```

If you send [Managed Better Auth emails through Resend](/docs/guides/resend), join the recipients with `neon_auth.user` to see which users' sign-in codes bounce:

```sql
SELECT u.email, e.bounce_message, e.event_created_at
FROM resend_wh_emails e
JOIN neon_auth.user u ON u.email = ANY (e.to_addresses)
WHERE e.event_type = 'email.bounced'
ORDER BY e.event_created_at DESC;
```

The ingester's [example queries](https://github.com/resend/resend-webhooks-ingester/blob/main/queries_examples.md) cover open rates, click-through rates, and the most clicked links.

## Test on a branch

Each Neon [branch](/docs/introduction/branching) has its own copy of the tables, so a Vercel preview deployment can write test events to a branch instead of production. Resend sends every event in your account to every webhook, so the branch also receives your production emails' events while its webhook is enabled.

<Steps>

## Create a branch

```bash
neon branches create --name preview/resend-webhooks
```

The branch starts with a copy of the three tables and their rows.

## Deploy a preview

Deploy a preview with the branch's connection string. `-e` sets the variable for this deployment only:

```bash shouldWrap
vercel deploy -e NEON_DATABASE_URL="$(neon connection-string preview/resend-webhooks)"
```

Each preview deployment gets a new URL, so give it a stable alias for the webhook to call. Pick an alias name that isn't taken, because `vercel.app` aliases are shared across all Vercel accounts:

```bash
vercel alias set <preview-url> <your-alias>.vercel.app
```

## Allow Resend to reach the preview

Vercel protects preview deployments by default, so a request from Resend gets a Vercel login page instead of reaching the ingester. Create a [Protection Bypass for Automation](https://vercel.com/docs/deployment-protection/methods-to-bypass-deployment-protection/protection-bypass-automation) secret for the project:

```bash shouldWrap
vercel project protection enable --protection-bypass --protection-bypass-secret your_bypass_secret
```

Use a random string for the secret, such as the output of `openssl rand -hex 16`.

Resend can't send custom headers, so the webhook passes the secret as the `x-vercel-protection-bypass` query parameter.

## Create a webhook for the preview

Create a second webhook for the alias, with the same events. Replace `your_bypass_secret` with the secret from the previous step:

```bash shouldWrap
curl -s https://api.resend.com/webhooks \
  -H "Authorization: Bearer $RESEND_API_KEY" \
  -H 'Content-Type: application/json' \
  -d '{
    "endpoint": "https://<your-alias>.vercel.app/neon?x-vercel-protection-bypass=your_bypass_secret",
    "events": [
      "email.sent", "email.delivered", "email.delivery_delayed", "email.complained",
      "email.bounced", "email.opened", "email.clicked", "email.failed",
      "email.scheduled", "email.suppressed", "email.received",
      "contact.created", "contact.updated", "contact.deleted",
      "domain.created", "domain.updated", "domain.deleted"
    ]
  }'
```

Note the webhook's `id` from the response, for the clean-up step. Deploy the preview again with the new webhook's signing secret, and point the alias at the new deployment:

```bash shouldWrap
vercel deploy -e NEON_DATABASE_URL="$(neon connection-string preview/resend-webhooks)" -e RESEND_WEBHOOK_SECRET=whsec_your_signing_secret
vercel alias set <new-preview-url> <your-alias>.vercel.app
```

## Send a test email

Send an email to `bounced@resend.dev` as in [Send test emails](#send-test-emails), then query the branch:

```bash
neon psql preview/resend-webhooks -- -c "SELECT event_type, to_addresses FROM resend_wh_emails ORDER BY event_created_at DESC LIMIT 5"
```

The `email.sent` and `email.bounced` events are in the branch's table. Production stores them too, through its own webhook.

## Clean up

Delete the preview webhook with the `id` from its response, and then delete the branch, which also deletes its copy of the tables:

```bash shouldWrap
curl -s -X DELETE https://api.resend.com/webhooks/<webhook-id> \
  -H "Authorization: Bearer $RESEND_API_KEY"
neon branches delete preview/resend-webhooks
```

</Steps>

<NeedHelp/>
