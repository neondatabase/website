---
title: Send email with Mailtrap
subtitle: Send Managed Better Auth emails through Mailtrap, catch the emails of preview branches in Email Sandbox, and store email events in Lakebase Postgres on Neon
summary: >-
  How to use Mailtrap with Neon: send Managed Better Auth sign-in codes, magic
  links, and verification and password reset emails through Mailtrap SMTP from
  your own domain, or with Mailtrap Email Templates from a webhook handler,
  point preview branches at Mailtrap Email Sandbox so test sign-ups never reach
  real inboxes, and store Mailtrap delivery, bounce, spam, and unsubscribe
  webhooks in Lakebase Postgres on Neon.
enableTableOfContents: true
updatedOn: '2026-12-18T20:38:47.300Z'
---

[Mailtrap](https://mailtrap.io) is an email platform for developers. It sends transactional and bulk email through its [Email API](https://docs.mailtrap.io/email-live-sending/setup/api-integration) and [SMTP](https://docs.mailtrap.io/email-live-sending/setup/smtp-integration). Its [Email Sandbox](https://docs.mailtrap.io/getting-started/email-sandbox) catches the emails that test and staging environments send, so they never reach real inboxes.

You can use Mailtrap with Neon in four ways:

| What you want                                                        | How it works                                                                       | Where to start                                                                                 |
| -------------------------------------------------------------------- | ---------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| Send Managed Better Auth emails from your own domain                 | Managed Better Auth sends its emails through Mailtrap SMTP                         | [Send Managed Better Auth emails](#send-managed-better-auth-emails-through-mailtrap-smtp)      |
| Send Managed Better Auth emails with your own designs                | A webhook handler sends each email with a Mailtrap Email Template                  | [Use Mailtrap Email Templates](#send-managed-better-auth-emails-with-mailtrap-email-templates) |
| Keep test sign-ups out of real inboxes                               | Preview branches send their Managed Better Auth emails to Email Sandbox            | [Catch emails from preview branches](#catch-the-emails-of-preview-branches-in-email-sandbox)   |
| Keep a record of deliveries, bounces, spam reports, and unsubscribes | Mailtrap webhooks call a Neon Function that writes each event to Lakebase Postgres | [Store email events](#store-mailtrap-email-events-in-postgres)                                 |

To send from your own domain, add and [verify a sending domain](https://docs.mailtrap.io/general/sending-domain) in Mailtrap first.

## Send Managed Better Auth emails through Mailtrap SMTP

By default, [Managed Better Auth](/docs/auth/overview) sends its emails, such as verification codes and password reset codes, from a shared Neon address. When you add a [custom SMTP provider](/docs/auth/production-checklist#email-provider), the same emails go out from your own address through Mailtrap. Neon's default email templates stay the same.

<Steps>

## Get your SMTP credentials

Mailtrap lists the SMTP credentials for each domain on the [Sending Setup](https://mailtrap.io/api-smtp/sending-setup) page, under the **Transactional** stream. You need these values:

| Field        | Value                                                                                         |
| ------------ | --------------------------------------------------------------------------------------------- |
| Host         | `live.smtp.mailtrap.io`, or `live.smtp.eu.mailtrap.io` for an EU account                      |
| Port         | `587` (STARTTLS) or `465` (TLS)                                                               |
| Username     | `api`                                                                                         |
| Password     | A Mailtrap [API token](https://docs.mailtrap.io/general/api-tokens) with access to the domain |
| Sender email | An address on your verified domain, such as `auth@mail.example.com`                           |
| Sender name  | Your app's name                                                                               |

## Configure the SMTP provider

From a directory [linked](/docs/cli/link) to your Neon project, read your Mailtrap API token into `MAILTRAP_API_TOKEN`. `read -s` doesn't show the token as you paste it, and the token doesn't end up in your shell history:

```bash
read -rs MAILTRAP_API_TOKEN && export MAILTRAP_API_TOKEN
```

Then run [`neon neon-auth config email-provider update`](/docs/cli/neon-auth#config-email-provider-update):

```bash shouldWrap
neon neon-auth config email-provider update --type standard --host live.smtp.mailtrap.io --port 587 --username api --password "$MAILTRAP_API_TOKEN" --sender-email auth@mail.example.com --sender-name "Acme"
```

For an account in the EU region, use `--host live.smtp.eu.mailtrap.io`.

## Send a test email

```bash
neon neon-auth config email-provider test --recipient-email you@example.com
```

The email arrives from your sender address and appears in Mailtrap's [Email Logs](https://docs.mailtrap.io/email-live-sending/analytics/logs). Emails your app triggers, such as a verification code or a password reset code, now arrive from the same address.

If the sender address isn't on a verified domain, the command fails with an error such as `550 5.7.1 Sending from domain example.com is not allowed`.

</Steps>

Set the provider on your production branch. Branches you create from it send through Mailtrap too, unless you [point them at Email Sandbox](#catch-the-emails-of-preview-branches-in-email-sandbox).

## Send Managed Better Auth emails with Mailtrap Email Templates

With custom SMTP, Neon keeps its default emails. To send your own designs, subscribe a Managed Better Auth [webhook](/docs/auth/guides/webhooks) to the `send.otp` and `send.magic_link` events. Managed Better Auth then skips its own email for those events, including the one it would send over SMTP. It calls your webhook handler with the code or link instead, and the handler sends it with a Mailtrap [Email Template](https://docs.mailtrap.io/general/email-templates).

You create one template for each email your app sends, with `{{otp_code}}` or `{{link_url}}` as its template variable. Give each template its own category, such as `Sign-in code`. You can then filter the emails in Email Logs and [count their outcomes](#store-mailtrap-email-events-in-postgres).

Mailtrap's guide runs the handler as a Neon Function in your Neon project:

<DetailIconCards>
<a href="https://docs.mailtrap.io/integrations/guides/neon/managed-better-auth" description="Send Managed Better Auth emails with Mailtrap SMTP or with Email Templates from a Neon Function" icon="code">Send Managed Better Auth emails with Mailtrap</a>
</DetailIconCards>

<Admonition type="warning">
Once you subscribe to `send.otp` or `send.magic_link`, Neon stops sending those emails itself. If the handler fails, or has no template for an email type, the user doesn't get that email. A magic sign-in link or a verification link then fails the request with `WEBHOOK_DELIVERY_FAILED`, but email codes and password reset links still report success to your app.
</Admonition>

## Catch the emails of preview branches in Email Sandbox

Each Neon [branch](/docs/introduction/branching) has its own Managed Better Auth settings, so a preview branch can send its emails to Mailtrap [Email Sandbox](https://docs.mailtrap.io/getting-started/email-sandbox) while production sends through Mailtrap SMTP. The sign-up and sign-in emails of your preview environments and tests then stay in a sandbox, where an end-to-end test can read the code with the [Sandbox API](https://docs.mailtrap.io/email-sandbox/sandbox-api-integration).

<Admonition type="warning">
A new branch copies the Managed Better Auth settings of its parent, including the email provider and the webhooks. A preview branch created from production sends real emails until you switch it.
</Admonition>

Get the SMTP username and password of your sandbox with the Mailtrap API. Every Mailtrap account starts with one sandbox, named **My Sandbox**:

```bash shouldWrap
curl -s https://mailtrap.io/api/sandboxes \
  -H "Authorization: Bearer $MAILTRAP_API_TOKEN" | jq '.[] | {id, name, username, password}'
```

Export the `username` and `password` of the sandbox as `MAILTRAP_SANDBOX_USERNAME` and `MAILTRAP_SANDBOX_PASSWORD`. Then point the preview branch at the sandbox, and turn off the webhooks it copied from production, so that its emails go through SMTP:

```bash shouldWrap
neon neon-auth config email-provider update --branch preview/pr-123 --type standard --host sandbox.smtp.mailtrap.io --port 587 --username "$MAILTRAP_SANDBOX_USERNAME" --password "$MAILTRAP_SANDBOX_PASSWORD" --sender-email auth@mail.example.com --sender-name "Acme"
neon neon-auth config webhook update --branch preview/pr-123 --enabled false
```

The second command turns off every webhook on the branch. If the branch needs webhooks for other events, such as `user.created`, keep them on and leave out `send.otp` and `send.magic_link` instead:

```bash shouldWrap
neon neon-auth config webhook update --branch preview/pr-123 --enabled true --url https://your-app.example.com/api/auth-webhook --enabled-events user.created
```

For an account in the EU region, use `https://eu.mailtrap.io` for the API and `sandbox.smtp.eu.mailtrap.io` as the host.

Your Email Sandbox plan sets how many emails a sandbox accepts every 10 seconds. The sandbox rejects the emails over that limit, and Managed Better Auth still reports them as sent. Mailtrap's guide has a script that switches each new preview branch in CI, and an end-to-end test that signs in with a code from the sandbox:

<DetailIconCards>
<a href="https://docs.mailtrap.io/integrations/guides/neon/email-sandbox" description="Switch preview branches to Email Sandbox in CI and sign in with a code from the Sandbox API" icon="code">Test Managed Better Auth emails on Neon branches with Email Sandbox</a>
</DetailIconCards>

## Store Mailtrap email events in Postgres

Mailtrap [webhooks](https://docs.mailtrap.io/general/webhooks) report what happened to each email: delivered, bounced, reported as spam, unsubscribed, opened, or clicked. A Neon Function can verify each webhook and write it to Lakebase Postgres, so you can join email outcomes with your users and stop emailing addresses that bounce.

<DetailIconCards>
<a href="/docs/guides/mailtrap-webhooks" description="Receive Mailtrap webhooks in a Neon Function, store them in Lakebase Postgres, and test on a branch" icon="code">Store Mailtrap webhook events in Lakebase Postgres on Neon</a>
</DetailIconCards>

For an overview of the ways to use Mailtrap with Neon on the Mailtrap side, see [Neon](https://docs.mailtrap.io/integrations/guides/neon) in the Mailtrap docs.

<NeedHelp/>
