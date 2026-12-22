---
title: Auth production checklist
subtitle: Required configuration before launching with Managed Better Auth
summary: >-
  Required steps before going live with Managed Better Auth: trusted domains, custom SMTP
  provider, application name, OAuth credentials, email verification, and
  disabling localhost access. Use this page when Managed Better Auth is already configured
  for development and you need to confirm every production-blocking setting
  before launch. The default shared SMTP provider (`auth@mail.myneon.app`) is
  rate-limited and does not support verification links. A custom SMTP provider
  is required for both.
enableTableOfContents: true
updatedOn: '2026-12-22T19:09:13.338Z'
---

Complete these steps before taking your application to production with Managed Better Auth.

<CheckList title="Auth production checklist">

<CheckItem title="1. Configure trusted domains" href="/docs/auth/guides/configure-domains">
  Add your production domain(s) to enable OAuth and email verification redirects.
</CheckItem>

<CheckItem title="2. Set up custom email provider" href="/docs/auth/production-checklist#email-provider">
  Replace shared SMTP (`auth@mail.myneon.app`) with your own email service for reliable delivery and higher limits. A custom email provider is also required if you want to use verification links instead of verification codes.
</CheckItem>

<CheckItem title="3. Customize application name" href="/docs/auth/production-checklist#application-name">
  Set the name your users see in user-facing auth messages. Applies to Managed Better Auth integrations. Defaults to the Neon project name.
</CheckItem>

<CheckItem title="4. Configure OAuth credentials (if using OAuth)" href="/docs/auth/guides/setup-oauth#production-setup">
  Set up your own OAuth apps (Google, GitHub, Vercel, Microsoft, Apple, or Discord). Shared Google credentials are for development only ([details](/docs/auth/guides/setup-oauth#development-mode)). Replace them with your own before launch.
</CheckItem>

<CheckItem title="5. Enable email verification (recommended)" href="/docs/auth/guides/email-verification">
  **Email verification is not enabled by default.** Since anyone can sign up for your application, enabling email verification adds an important verification step to ensure users own their email address.
</CheckItem>

<CheckItem title="6. Disable localhost access" href="/docs/auth/production-checklist#localhost-access">
  Disable the "Allow Localhost" setting in your project's **Settings** → **Better Auth** page. This setting is enabled by default for development but should be disabled in production to improve security.
</CheckItem>

</CheckList>

## Email provider (#email-provider)

Managed Better Auth uses a shared SMTP provider (`auth@mail.myneon.app`) by default for development and testing. For production, configure your own email provider for better deliverability and higher sending limits.

A custom SMTP provider uses your sender address but still sends Neon's default email templates. For full control over email branding, content, and HTML templates, use webhooks to intercept email events and send through your own email service. See [Customize emails](/docs/auth/guides/customize-emails).

### Configure custom SMTP

Any SMTP service works. The CLI and API examples on this page use [Resend](/docs/guides/resend). [Verify a domain](https://resend.com/docs/dashboard/domains/introduction) in Resend, create an [API key](https://resend.com/api-keys), and use the values from Resend's [SMTP settings](https://resend.com/docs/send-with-smtp):

| Field        | Resend value                                                   |
| ------------ | -------------------------------------------------------------- |
| Host         | `smtp.resend.com`                                              |
| Port         | `465` (SSL/TLS) or `587` (STARTTLS)                            |
| Username     | `resend`                                                       |
| Password     | Your Resend API key                                            |
| Sender email | An address on your verified domain, such as `auth@example.com` |
| Sender name  | Your app's name                                                |

For another provider, such as Gmail (`smtp.gmail.com`), use the host, port, username, and password from its SMTP settings.

<Tabs labels={["Console", "CLI", "API"]}>

<TabItem>

In your project's **Settings** → **Better Auth** page, configure your email provider:

1. Select **Custom SMTP provider**
2. Enter your SMTP credentials:
   - **Host**: Your SMTP server hostname (for example, `smtp.gmail.com`)
   - **Port**: SMTP port (typically `465` for SSL or `587` for TLS)
   - **Username**: Your SMTP username
   - **Password**: Your SMTP password or app-specific password
   - **Sender email**: Email address to send from
   - **Sender name**: Display name for sent emails
3. Click **Save**

</TabItem>

<TabItem>

Configure a standard SMTP provider with [`neon neon-auth config email-provider update`](/docs/cli/neon-auth#config-email-provider-update):

```bash shouldWrap
neon neon-auth config email-provider update --type standard --host smtp.resend.com --port 465 --username resend --password "$RESEND_API_KEY" --sender-email auth@example.com --sender-name "Example App"
```

</TabItem>

<TabItem>

Update the provider with the [Update email provider configuration](/docs/reference/api/auth/update-neon-auth-email-provider) endpoint. Replace `{project_id}` and `{branch_id}` with your project and branch IDs, and `re_123456789` with your Resend API key:

```bash shouldWrap
curl -X PATCH 'https://console.neon.tech/api/v2/projects/{project_id}/branches/{branch_id}/auth/email_provider' \
  -H "Authorization: Bearer $NEON_API_KEY" \
  -H 'Content-Type: application/json' \
  -d '{"type": "standard", "host": "smtp.resend.com", "port": 465, "username": "resend", "password": "re_123456789", "sender_email": "auth@example.com", "sender_name": "Example App"}'
```

</TabItem>

</Tabs>

To check the settings, send a test email with [`neon neon-auth config email-provider test`](/docs/cli/neon-auth#config-email-provider-test):

```bash
neon neon-auth config email-provider test --recipient-email you@example.com
```

### Email provider requirements

- **Verification links**: Require a custom email provider
- **Verification codes**: Work with shared or custom email providers
- **Password reset**: Works with shared or custom email providers

<Admonition type="note">
The shared email provider (`auth@mail.myneon.app`) is suitable for development and testing. For production applications, use a custom email provider for better deliverability and to avoid rate limits.
</Admonition>

### Keep test email out of real inboxes

No single setting stops all email. The email provider is always either the shared provider or your own SMTP server, and you can't set it to none. Some settings turn off individual messages, such as verification emails or [organization invitation emails](/docs/auth/guides/plugins/organization). Any message that's still on, such as a password reset or a sign-in code, goes out as a real email through your provider. If you subscribe a delivery webhook to `send.otp` or `send.magic_link`, your webhook handles those messages instead.

To keep test messages out of real inboxes, point custom SMTP at an email testing service that captures messages. Managed Better Auth still sends each message, and the testing service keeps it in a test inbox.

Webhooks and SMS send nothing unless you set them up. Managed Better Auth calls your webhook only after you enable it and subscribe to events, and it doesn't deliver SMS itself. See [Webhooks](/docs/auth/guides/webhooks).

## Application name (#application-name)

Managed Better Auth uses the application name in user-facing auth messages, such as verification emails and password resets. By default, this is set to the Neon project name. This setting is available for Managed Better Auth integrations only.

To set a custom application name:

1. Go to **Settings** → **Better Auth** in your Neon project
2. In the **Project Info** section, edit the **Application Name** field

Each branch manages its own application name independently, so preview and development branches can use different names than production.

You can also update the application name via the API. See [Update auth configuration](/docs/auth/guides/manage-auth-api#update-auth-configuration).

## Localhost access (#localhost-access)

The "Allow Localhost" setting in your project's **Settings** → **Better Auth** page is enabled by default to allow authentication requests from localhost during development.

### Disable for production

For production environments, disable this setting to improve security:

1. Go to **Settings** → **Better Auth** in your Neon project
2. Find the **Allow Localhost** toggle
3. Disable the toggle

<Admonition type="important">
Only enable "Allow Localhost" for local development. Disabling this setting in production prevents unauthorized authentication requests from localhost, improving your application's security posture.
</Admonition>

<NeedHelp/>
