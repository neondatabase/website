---
title: Send email with Resend
subtitle: Send Managed Better Auth emails through Resend, send email from Neon Functions, store Resend events in Lakebase Postgres on Neon, and build inbound and scheduled email on Neon
summary: >-
  How to use Resend with Neon: send Managed Better Auth verification and
  password reset emails through Resend SMTP or a webhook with React Email and
  Resend Templates, send email from a Neon Function with the resend-email
  template, store Resend webhook events in Lakebase Postgres on Neon with the
  Resend webhook ingester, answer inbound email with an AI agent, and send
  scheduled digests with Function Triggers and Batch Sending.
enableTableOfContents: true
updatedOn: '2026-12-29T21:55:49.448Z'
---

[Resend](https://resend.com) is a developer-focused email API and delivery platform. You can send email with its API, SDKs, or SMTP, and design emails with [React Email](https://react.email) or [Templates](https://resend.com/docs/dashboard/templates/introduction). Resend can also receive email on your own domain or a Resend address, and it sends a [webhook](https://resend.com/docs/webhooks/introduction) for each delivery, bounce, and received email.

You can use Resend with Neon in six ways:

| What you want                                                           | How it works                                                                                           | Where to start                                                                          |
| ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------- |
| Send Managed Better Auth emails from your own domain                    | Managed Better Auth sends its emails through Resend SMTP                                               | [Send Managed Better Auth emails](#send-managed-better-auth-emails-through-resend-smtp) |
| Design Managed Better Auth emails yourself                              | A webhook handler sends each email with React Email or a Resend Template                               | [Customize the emails](#customize-managed-better-auth-emails)                           |
| Send transactional email from your backend                              | A Neon Function calls the Resend API                                                                   | [Send email from Neon Functions](#send-email-from-neon-functions)                       |
| Keep a record of deliveries, bounces, complaints, and received email    | Resend's webhook ingester writes each event to Lakebase Postgres                                       | [Store email events](#store-resend-email-events-in-lakebase-postgres)                   |
| Answer email sent to a support address                                  | Resend Receiving calls a Neon Function that replies with AI Gateway in the same thread                 | [Answer inbound email](#answer-inbound-email-with-an-ai-agent)                          |
| Send each user a weekly summary, and start onboarding emails at sign-up | A scheduled Function Trigger sends digests with Batch Sending, and new users start a Resend Automation | [Send scheduled digests](#send-scheduled-digests-and-onboarding-emails)                 |

Each way needs a [verified domain](https://resend.com/docs/dashboard/domains/introduction) in Resend and a Resend [API key](https://resend.com/api-keys).

## Send Managed Better Auth emails through Resend SMTP

By default, [Managed Better Auth](/docs/auth/overview) sends its emails, such as verification codes and password reset codes, from a shared Neon address. With a [custom SMTP provider](/docs/auth/production-checklist#email-provider), it sends the same emails from your own address through Resend. Neon's default email templates stay the same.

Use Resend's [SMTP settings](https://resend.com/docs/send-with-smtp) on the branch your app uses:

| Field        | Value                                                               |
| ------------ | ------------------------------------------------------------------- |
| Host         | `smtp.resend.com`                                                   |
| Port         | `465` (SSL/TLS) or `587` (STARTTLS)                                 |
| Username     | `resend`                                                            |
| Password     | Your Resend API key                                                 |
| Sender email | An address on your verified domain, such as `auth@mail.example.com` |
| Sender name  | Your app's name                                                     |

From a directory [linked](/docs/cli/link) to your Neon project, run [`neon neon-auth config email-provider update`](/docs/cli/neon-auth#config-email-provider-update):

```bash shouldWrap
neon neon-auth config email-provider update --type standard --host smtp.resend.com --port 465 --username resend --password "$RESEND_API_KEY" --sender-email auth@mail.example.com --sender-name "Acme"
```

Send a test email to check the settings:

```bash
neon neon-auth config email-provider test --recipient-email you@example.com
```

The email arrives from your sender address and appears on the Resend [Emails](https://resend.com/emails) page. Emails your app triggers, such as a verification code or a password reset code, now arrive from the same address.

Each branch has its own email provider settings, and a new branch copies the settings of its parent. Set the provider on your production branch, and branches you create from it send through Resend too.

## Customize Managed Better Auth emails

To use your own emails instead of Neon's templates, handle the `send.otp` and `send.magic_link` [webhook](/docs/auth/guides/webhooks) events and send each email through the Resend API. While a webhook subscribes to those events, Managed Better Auth sends those emails to the webhook instead of through SMTP. See [Customize emails](/docs/auth/guides/customize-emails) for the events and their payloads.

<DetailIconCards>
<a href="/guides/neon-auth-webhooks-nextjs" description="Send each Managed Better Auth email from a Next.js webhook handler with React Email components or Resend Templates" icon="code">Customizing Managed Better Auth with webhooks</a>
</DetailIconCards>

Resend's [Managed Better Auth example](https://github.com/resend/resend-examples/tree/main/neon-resend-examples/managed-better-auth) is a full Next.js app with the same webhook handler and React Email templates.

## Send email from Neon Functions

The `resend-email` [Function template](/functions/templates/resend-email) is a [Neon Function](/docs/compute/functions/overview) with a `/send` route that sends an email through the Resend API. The route requires a bearer token, because Neon Function URLs are public.

<Steps>

## Add the function to your project

From a directory [linked](/docs/cli/link) to your Neon project, add the template and install its dependencies:

```bash
neon functions add resendemail --template resend-email
npm install @neon/config @neon/env
npm install resend
```

The CLI writes the function to `functions/resendemail/`, declares it in [`neon.ts`](/docs/reference/neon-ts), and lists its environment variables in `.env.example`.

## Set your Resend keys

Add your Resend API key, a sender on your verified domain, and a token for callers to `.env.local`:

```bash filename=".env.local"
RESEND_API_KEY=re_your_api_key
RESEND_FROM="Acme <hello@mail.example.com>"
RESEND_FUNCTION_TOKEN=your_random_token
```

The token must be at least 32 characters. To generate one, run `openssl rand -hex 32`.

## Deploy the function

```bash
neon deploy --env .env.local
neon functions get resendemail
```

`neon functions get` prints the function URL.

## Send an email

```bash shouldWrap
curl -s https://<function-url>/send \
  -H "Authorization: Bearer your_random_token" \
  -H 'Content-Type: application/json' \
  -d '{
    "to": "delivered@resend.dev",
    "subject": "Hello from Neon",
    "text": "This was sent by a Neon Function."
  }'
```

Use the token from `.env.local`. The function returns the Resend email `id`, and the email appears on the Resend [Emails](https://resend.com/emails) page. `delivered@resend.dev` is one of Resend's [test addresses](https://resend.com/docs/dashboard/emails/send-test-emails), which accept email without hurting your domain's reputation.

</Steps>

The body takes `html`, `text`, or both, `to` can be one address or up to 50, and `replyTo` is optional. The [template README](https://github.com/neondatabase/examples/tree/main/registry/resend-email) lists every field and error. To start from a complete project instead, clone Resend's [Neon Functions example](https://github.com/resend/resend-examples/tree/main/neon-resend-examples/functions), which is the same template.

## Store Resend email events in Lakebase Postgres

Resend webhooks report what happened to each email: sent, delivered, bounced, marked as spam, or received. Resend's open-source webhook ingester has a `/neon` route that verifies each webhook and writes it to Lakebase Postgres, so you can join email outcomes with your users and stop emailing addresses that bounce.

<DetailIconCards>
<a href="/docs/guides/resend-webhooks" description="Deploy the Resend webhook ingester with its Neon route, query delivery outcomes, and test on a branch with a Vercel preview" icon="code">Store Resend webhook events in Lakebase Postgres</a>
</DetailIconCards>

## Answer inbound email with an AI agent

[Resend Receiving](https://resend.com/docs/dashboard/receiving/introduction) gives your account a receiving address and sends an `email.received` webhook for each email. A Neon Function can store the thread in Lakebase Postgres and its attachments in Object Storage, write an answer with AI Gateway, and reply in the same thread.

<DetailIconCards>
<a href="/guides/resend-ai-support-inbox" description="Receive support email in a Neon Function, answer it with AI Gateway, store attachments in Object Storage, and test on a branch" icon="code">Build an AI support inbox with Resend and Neon</a>
</DetailIconCards>

## Send scheduled digests and onboarding emails

A [schedule trigger](/docs/compute/functions/triggers/schedule) can call a Neon Function every week to query Lakebase Postgres and send each user a digest with Resend [Batch Sending](https://resend.com/docs/dashboard/emails/batch-sending). The same function can add each new Managed Better Auth user to Resend [Contacts](https://resend.com/docs/dashboard/contacts/introduction) and send a [custom event](https://resend.com/docs/dashboard/automations/custom-events) that starts an onboarding [Automation](https://resend.com/docs/dashboard/automations/introduction).

<DetailIconCards>
<a href="/guides/resend-scheduled-digests" description="Send weekly digests with a Function Trigger and Batch Sending without duplicates on retries, and start a Resend Automation at sign-up" icon="code">Send scheduled digest emails with Neon Function Triggers and Resend</a>
</DetailIconCards>

<NeedHelp/>
