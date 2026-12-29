---
title: Customizing Managed Better Auth with webhooks
subtitle: Learn how to use Managed Better Auth webhooks to build custom authentication flows
author: dhanush-reddy
enableTableOfContents: true
createdAt: '2026-03-24T00:00:00.000Z'
updatedOn: '2026-12-29T11:26:29.276Z'
---

Managed Better Auth is a managed authentication and user management service that stores its data in your Neon database. By default, it handles common authentication flows and delivers OTPs for email verification and passwordless login.

You may need to customize how these messages are delivered or add extra logic to your authentication flow. Common scenarios include:

- **Multi-channel delivery:** Sending OTPs via SMS (e.g., with Twilio) or delivering notifications through WhatsApp or Slack instead of email.
- **Custom branding:** Using dedicated providers like [Resend](/docs/guides/resend), [AutoSend](/docs/guides/autosend), SendGrid, Postmark, or [Mailtrap](/docs/guides/mailtrap) to design branded email templates.
- **Localization:** Translating OTP or Magic Link messages dynamically based on the user’s language or region.
- **Analytics & integrations:** Logging user creation events to a CRM, triggering marketing automations, or syncing with third-party identity providers.
- **Signup validation:** Blocking disposable email domains, IP addresses, or implementing custom fraud detection logic before allowing user sign-ups.

For these cases, Managed Better Auth provides [**webhooks**](/docs/auth/guides/webhooks). Webhooks let you intercept authentication events (such as `send.otp`, `send.magic_link`, and `user.before_create`) and handle them with your own backend logic. For example, when you subscribe to `send.otp`, Managed Better Auth skips its default delivery, leaving your webhook handler in charge of sending the OTP. You control the content, the delivery method, and any side effects.

This guide shows you how to set up your own webhook handler in a Next.js app. You'll send OTPs with Resend, with email templates from [React Email](https://react.email) or [Resend Templates](https://resend.com/docs/dashboard/templates/introduction). You'll also set up a blocking webhook handler that rejects sign-ups with disposable email addresses. You can modify it to send SMS or WhatsApp messages with Twilio, if you like.

## Prerequisites

Before you begin, ensure you have the following:

- **Node.js:** Version `18` or later installed on your machine.
- **Neon account:** A free Neon project. If you don't have one, sign up at [Neon](https://console.neon.tech/signup).
- **Email provider account:** A [Resend](https://resend.com) account to send custom emails.
- **ngrok** (or a similar tunneling tool): To test webhooks locally, you will need `ngrok` installed and configured on your machine. See the [ngrok Quickstart](https://ngrok.com/docs/getting-started/) to sign up, install the CLI, and authenticate with your auth token.

See the [Managed Better Auth webhooks reference](/docs/auth/guides/webhooks) for complete event payload fields, required response formats, retry behavior, and signature verification details.

<Steps>

## Create a Neon project with Auth

You'll need a Neon project with Auth enabled to generate webhook events.

1. **Create a Neon project:** Navigate to the [Neon Console](https://console.neon.tech) to create a new Neon project. Give your project a name, such as `neon-webhooks-demo`.
2. **Enable Auth:**
   - In the Neon Console, open the **Better Auth** page.
   - Click **Enable Auth** to set up authentication for your project.
3. **Copy your credentials:**
   - **Managed Better Auth URL:** Found under **Settings** > **Better Auth** > **Project Info** as **Auth URL**.
     ![Managed Better Auth URL](/docs/auth/neon-auth-base-url.png)
   - **Neon API key:** Create an API key in the Neon Console (see [Creating API keys](/docs/manage/api-keys#creating-api-keys)). You'll need it to register your webhook.
     ![Neon API Key](/docs/manage/org_api_keys.png)
   - **Neon Project ID**: Found in your project settings.
   - **Neon Branch ID**: Found in the Branches section of your project. Click on the branch you are using (e.g., `production`) to find the Branch ID.

## Set up the Next.js application

Create a new Next.js project and install the dependencies for Managed Better Auth and your email provider.

```bash
npx create-next-app@latest neon-webhooks-demo --yes
cd neon-webhooks-demo
```

Install the required packages:

```bash
npm install @neondatabase/auth@latest @neondatabase/auth-ui @neondatabase/neon-js@latest resend react-email
```

## Set up your email provider

Create a Resend [API key](https://resend.com/docs/dashboard/api-keys/introduction) and [verify a domain](https://resend.com/docs/dashboard/domains/introduction). For a quick test, you can send from `onboarding@resend.dev`, but Resend only delivers mail from that address to your own Resend account's email. The handler builds each email from a [React Email](https://react.email) component, so there's nothing else to set up in Resend. To edit the emails in the Resend dashboard instead, see [Send with Resend Templates](#optional-send-with-resend-templates).

## Configure environment variables

Create a `.env.local` file in the root of your project. Add your API keys, Managed Better Auth details, and email provider settings.
Generate a random string of at least 32 characters for `NEON_AUTH_COOKIE_SECRET`. For example, run `openssl rand -base64 32`.

```bash
# Neon configuration
NEON_AUTH_BASE_URL="https://ep-xxx.neon.tech/neondb/auth"
NEON_AUTH_COOKIE_SECRET="your-random-string" # openssl rand -base64 32
NEON_API_KEY="your-neon-api-key"
NEON_PROJECT_ID="your-project-id"
NEON_BRANCH_ID="your-branch-id"

# Resend configuration
RESEND_API_KEY="re_123456789"
# An address on your verified domain
EMAIL_FROM="My App <auth@yourdomain.com>"
```

## Configure Managed Better Auth in Next.js

Set up the Managed Better Auth SDK to handle user sessions, API routing, and the frontend UI.

1.  **Create the server client:** Create `lib/auth/server.ts`:

    ```typescript shouldWrap
    import { createNeonAuth } from '@neondatabase/auth/next/server';

    export const auth = createNeonAuth({
      baseUrl: process.env.NEON_AUTH_BASE_URL!,
      cookies: { secret: process.env.NEON_AUTH_COOKIE_SECRET! },
    });
    ```

2.  **Create the browser client:** Create `lib/auth/client.ts`:

    ```typescript shouldWrap
    'use client';
    import { createAuthClient } from '@neondatabase/auth/next';

    export const authClient = createAuthClient();
    ```

3.  **Set up the Auth API route:** Create `app/api/auth/[...path]/route.ts`. This proxies Next.js auth requests to the Managed Better Auth service:

    ```typescript shouldWrap
    import { auth } from '@/lib/auth/server';
    export const { GET, POST } = auth.handler();
    ```

4.  **Add Managed Better Auth styles:** Update `app/globals.css` to include the Managed Better Auth UI styles:

    ```css
    @import 'tailwindcss';
    @import '@neondatabase/auth-ui/tailwind'; /* [!code ++]

    /* other styles.. */
    ```

5.  **Add Managed Better Auth UI provider:** Update `app/layout.tsx` to wrap your application with the `NeonAuthUIProvider`, which supplies authentication context and UI components.

    ```tsx shouldWrap
    import { authClient } from '@/lib/auth/client';
    import { NeonAuthUIProvider, UserButton } from '@neondatabase/auth-ui';
    import './globals.css';

    export default function RootLayout({ children }: { children: React.ReactNode }) {
      return (
        <html lang="en" suppressHydrationWarning>
          <body>
            <NeonAuthUIProvider authClient={authClient as any} emailOTP social={{ providers: ['google'] }}>
              <header className="flex h-16 items-center justify-between border-b p-4">
                <h1 className="text-xl font-bold">Managed Better Auth Webhooks Demo</h1>
                <UserButton size={'icon'} />
              </header>
              {children}
            </NeonAuthUIProvider>
          </body>
        </html>
      );
    }
    ```

6.  **Create Auth page:** Create `app/auth/[path]/page.tsx` for the authentication UI using Neon's pre-built components.

    ```tsx shouldWrap
    import { AuthView } from '@neondatabase/auth-ui';

    export const dynamicParams = false;

    export default async function AuthPage({ params }: { params: Promise<{ path: string }> }) {
      const { path } = await params;

      return (
        <main className="container mx-auto flex grow flex-col items-center justify-center gap-3 self-center p-4 md:p-6">
          <AuthView path={path} />
        </main>
      );
    }
    ```

7.  **Create the main page:** Overwrite `app/page.tsx` with a simple app that shows a "Logged In" state or a link to sign up.

    ```tsx collapse={3-5, 13-30} shouldWrap
    'use client';

    import { UserButton } from '@neondatabase/auth-ui';
    import { authClient } from '@/lib/auth/client';
    import Link from 'next/link';

    export default function Home() {
      const { data: session, isPending } = authClient.useSession();

      if (isPending) return <div className="flex min-h-screen items-center justify-center">Loading...</div>;

      return (
        <main className="flex min-h-screen flex-col items-center justify-center p-8">
          {session?.user ? (
            <div className="bg-white p-8 rounded-xl shadow-sm text-center space-y-4 dark:bg-gray-800">
              <h1 className="text-2xl font-bold">Welcome, {session.user.email}</h1>
              <p className="text-gray-500 dark:text-gray-400">You successfully bypassed the default email provider!</p>
              <div className="flex justify-center mt-4">
                <UserButton size={"sm"} />
              </div>
            </div>
          ) : (
            <div className="w-full max-w-md text-center">
              <h1 className="text-3xl font-bold mb-8">Managed Better Auth Webhooks Demo</h1>
              <Link href="/auth/sign-up" className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700">
                Sign In / Sign Up
              </Link>
            </div>
          )}
        </main>
      );
    }
    ```

## Create the webhook

### Implement webhook signature verification

Next, build the webhook functionality. Managed Better Auth uses EdDSA (Ed25519) signatures with detached JWS to secure webhook payloads. Verify these signatures so no one can forge authentication events.

Create `lib/neon-webhook.ts`:

```typescript shouldWrap
import crypto from 'node:crypto';

export async function verifyNeonWebhook(rawBody: string, headers: Headers) {
  const signature = headers.get('neon-better-auth-signature');
  const kid = headers.get('neon-better-auth-signature-kid');
  const timestamp = headers.get('neon-better-auth-timestamp');

  if (!signature || !kid || !timestamp) {
    throw new Error('Missing required Neon webhook headers');
  }

  // 1. Fetch JWKS and find the matching key
  const res = await fetch(`${process.env.NEON_AUTH_BASE_URL}/.well-known/jwks.json`);
  const jwks = await res.json();
  const jwk = jwks.keys.find((k: any) => k.kid === kid);
  if (!jwk) throw new Error(`Key ${kid} not found in JWKS`);

  // 2. Import the Ed25519 public key
  const publicKey = crypto.createPublicKey({ key: jwk, format: 'jwk' });

  // 3. Parse detached JWS (header..signature)
  const [headerB64, emptyPayload, signatureB64] = signature.split('.');
  if (emptyPayload !== '') throw new Error('Expected detached JWS format');

  // 4. Reconstruct signing input (standard JWS, double base64url encoding)
  const payloadB64 = Buffer.from(rawBody, 'utf8').toString('base64url');
  const signaturePayload = `${timestamp}.${payloadB64}`;
  const signaturePayloadB64 = Buffer.from(signaturePayload, 'utf8').toString('base64url');
  const signingInput = `${headerB64}.${signaturePayloadB64}`;

  // 5. Verify Ed25519 signature
  const isValid = crypto.verify(
    null,
    Buffer.from(signingInput),
    publicKey,
    Buffer.from(signatureB64, 'base64url')
  );

  if (!isValid) throw new Error('Invalid webhook signature');

  // 6. Check timestamp freshness (prevent replay attacks - 5 min window)
  const ageMs = Date.now() - parseInt(timestamp, 10);
  if (ageMs > 5 * 60 * 1000) throw new Error('Webhook timestamp too old');

  return JSON.parse(rawBody);
}
```

### Design emails with React Email

Each email is a React component. Managed Better Auth sends six kinds of email: a code or a link for sign-in, email verification, and password reset. Four components cover them, because the verification and password reset emails can show either a code or a link.

Create `emails/auth-emails.tsx`:

```tsx filename="emails/auth-emails.tsx" collapse={14-48}
import { Body, Button, Container, Head, Heading, Html, Preview, Section, Text } from 'react-email';

type AuthEmailProps = {
  appName: string;
  preview: string;
  heading: string;
  intro: string;
  code?: string;
  url?: string;
  buttonText?: string;
};

function AuthEmail({ appName, preview, heading, intro, code, url, buttonText }: AuthEmailProps) {
  return (
    <Html lang="en">
      <Head />
      <Preview>{preview}</Preview>
      <Body style={{ backgroundColor: '#f4f4f5', fontFamily: 'Helvetica, Arial, sans-serif' }}>
        <Container style={{ backgroundColor: '#ffffff', borderRadius: 8, margin: '40px auto', maxWidth: 480, padding: 32 }}>
          <Text style={{ color: '#71717a', fontSize: 14, margin: 0 }}>{appName}</Text>
          <Heading as="h1" style={{ fontSize: 22, margin: '16px 0' }}>
            {heading}
          </Heading>
          <Text style={{ fontSize: 16, lineHeight: '24px' }}>{intro}</Text>
          {code && (
            <Section style={{ backgroundColor: '#f4f4f5', borderRadius: 8, padding: 16, textAlign: 'center' }}>
              <Text style={{ fontSize: 32, fontWeight: 700, letterSpacing: 6, margin: 0 }}>{code}</Text>
            </Section>
          )}
          {url && (
            <Button
              href={url}
              style={{ backgroundColor: '#111827', borderRadius: 8, color: '#ffffff', padding: '12px 20px' }}
            >
              {buttonText}
            </Button>
          )}
          <Text style={{ color: '#71717a', fontSize: 14, marginTop: 24 }}>
            If you didn&apos;t request this email, you can ignore it.
          </Text>
        </Container>
      </Body>
    </Html>
  );
}

type EmailProps = { appName: string; code?: string; url?: string };

export function SignInCodeEmail({ appName, code }: EmailProps) {
  return (
    <AuthEmail
      appName={appName}
      preview={`Your ${appName} sign-in code`}
      heading="Your sign-in code"
      intro="Enter this code to sign in."
      code={code}
    />
  );
}

export function MagicLinkEmail({ appName, url }: EmailProps) {
  return (
    <AuthEmail
      appName={appName}
      preview={`Sign in to ${appName}`}
      heading={`Sign in to ${appName}`}
      intro="Click the button to sign in."
      url={url}
      buttonText="Sign in"
    />
  );
}

export function VerifyEmail({ appName, code, url }: EmailProps) {
  return (
    <AuthEmail
      appName={appName}
      preview={`Verify your ${appName} email`}
      heading="Verify your email"
      intro={code ? 'Enter this code to verify your email address.' : 'Click the button to verify your email address.'}
      code={code}
      url={url}
      buttonText="Verify email"
    />
  );
}

export function ResetPasswordEmail({ appName, code, url }: EmailProps) {
  return (
    <AuthEmail
      appName={appName}
      preview={`Reset your ${appName} password`}
      heading="Reset your password"
      intro={code ? 'Enter this code to reset your password.' : 'Click the button to choose a new password.'}
      code={code}
      url={url}
      buttonText="Reset password"
    />
  );
}
```

Each component wraps the shared `AuthEmail` layout, so you change the branding in one place. A sign-in code and a password reset link render like this:

![The SignInCodeEmail component rendered with the code 482913](https://cdn.neonapi.io/public/guides/neon-auth-webhooks-nextjs-react-email-code.png)

![The ResetPasswordEmail component rendered with a Reset password button](https://cdn.neonapi.io/public/guides/neon-auth-webhooks-nextjs-react-email-link.png)

To preview the emails in your browser while you design them, see React Email's [manual setup](https://react.email/docs/getting-started/manual-setup).

### Send the emails

Create `lib/email.ts`. It exports `sendOtp` and `sendLink`, which send the code or link through your email provider:

```typescript filename="lib/email.ts"
import type { ReactElement } from 'react';
import { Resend } from 'resend';
import { User } from '@neondatabase/auth/types';
import { MagicLinkEmail, ResetPasswordEmail, SignInCodeEmail, VerifyEmail } from '@/emails/auth-emails';

const resend = new Resend(process.env.RESEND_API_KEY);
const appName = 'My App';

// One email per email type: its subject, its React Email component, and its Resend Template.
export const RESEND_EMAILS: Record<
    string,
    { subject: string; render: (value: string) => ReactElement; template: string; variable: 'CODE' | 'URL' }
> = {
    'send.otp:sign-in': {
        subject: `Your ${appName} sign-in code`,
        render: (code) => SignInCodeEmail({ appName, code }),
        template: 'auth-sign-in-code',
        variable: 'CODE',
    },
    'send.otp:email-verification': {
        subject: `Verify your ${appName} email`,
        render: (code) => VerifyEmail({ appName, code }),
        template: 'auth-verify-email-code',
        variable: 'CODE',
    },
    'send.otp:forget-password': {
        subject: `Reset your ${appName} password`,
        render: (code) => ResetPasswordEmail({ appName, code }),
        template: 'auth-reset-password-code',
        variable: 'CODE',
    },
    'send.magic_link:sign-in': {
        subject: `Sign in to ${appName}`,
        render: (url) => MagicLinkEmail({ appName, url }),
        template: 'auth-magic-link',
        variable: 'URL',
    },
    'send.magic_link:email-verification': {
        subject: `Verify your ${appName} email`,
        render: (url) => VerifyEmail({ appName, url }),
        template: 'auth-verify-email-link',
        variable: 'URL',
    },
    'send.magic_link:forget-password': {
        subject: `Reset your ${appName} password`,
        render: (url) => ResetPasswordEmail({ appName, url }),
        template: 'auth-reset-password-link',
        variable: 'URL',
    },
};

async function send(type: string, user: User, value: string) {
    const email = RESEND_EMAILS[type];
    // Neon skips its default email for this event, so fail instead of dropping it.
    if (!email) throw new Error(`No Resend email for ${type}`);

    console.log(`Sending Resend email ${type} to ${user.email}`);
    const { error } = await resend.emails.send({
        from: process.env.EMAIL_FROM!,
        to: user.email,
        subject: email.subject,
        react: email.render(value),
    });
    // Resend returns errors instead of throwing them.
    if (error) throw new Error(`Resend: ${error.message}`);
}

export async function sendOtp(eventData: any, user: User) {
    await send(`send.otp:${eventData.otp_type}`, user, eventData.otp_code);
}

export async function sendLink(eventData: any, user: User) {
    await send(`send.magic_link:${eventData.link_type}`, user, eventData.link_url);
}
```

If an email can't be sent, `send` throws, so the route returns `500` instead of dropping the email. Once you subscribe to an event, Neon skips its default email for it. The Resend SDK returns a rejected send, such as one from an unverified domain, as `error` instead of throwing it, so `send` checks it.

The `template` and `variable` fields are for [Resend Templates](#optional-send-with-resend-templates). The React Email setup doesn't use them.

### Create the webhook route

Create the endpoint that receives the events from Managed Better Auth. This route reads the raw text, verifies the signature using your helper, and routes the payload to the email functions or the blocking logic.

Create `app/api/webhooks/neon/route.ts`:

```typescript collapse={1-4}
import { NextRequest, NextResponse } from 'next/server';
import { verifyNeonWebhook } from '@/lib/neon-webhook';
import { sendLink, sendOtp } from '@/lib/email';
import { User } from '@neondatabase/auth/types';

export async function POST(request: NextRequest) {
    try {
        const rawBody = await request.text();
        const payload = await verifyNeonWebhook(rawBody, request.headers);
        const { event_type, event_data, user } = payload;

        // Route the event
        switch (event_type) {
            case 'send.otp':
                await sendOtp(event_data, user);
                return NextResponse.json({ success: true });

            case 'send.magic_link':
                await sendLink(event_data, user);
                return NextResponse.json({ success: true });

            case 'user.before_create':
                const validationResult = await handleUserBeforeCreate(user);
                // Blocking events must return specific JSON to allow/deny the action
                return NextResponse.json(validationResult);

            case 'user.created':
                console.log(`New user completely registered: ${user.email}`);
                return NextResponse.json({ success: true });

            default:
                console.log(`Unhandled event type: ${event_type}`);
                return NextResponse.json({ success: true });
        }
    } catch (error: any) {
        console.error('Webhook error:', error.message);
        return NextResponse.json(
            { error: error.message },
            { status: error.message.includes('signature') ? 400 : 500 }
        );
    }
}

// Example: Block signups from disposable domains
async function handleUserBeforeCreate(user: User) {
    const blockedDomains = ['spam.com', 'tempmail.org'];
    const userDomain = user.email.split('@')[1];

    if (blockedDomains.includes(userDomain)) {
        console.log(`Blocked signup for domain: ${userDomain}`);
        return {
            allowed: false,
            error_message: "Signups from this domain are not allowed. Please use a work email.",
            error_code: "DOMAIN_BLOCKED"
        };
    }

    return { allowed: true };
}
```

The above code does the following:

- Verifies the webhook signature and parses the payload.
- For `send.otp` events, it calls `sendOtp`, which sends the code through your email provider.
- For `send.magic_link` events, it calls `sendLink`, which sends the sign-in or password reset link through your email provider.
- For `user.before_create` events, it checks if the email domain is in a blocked list and returns a response to allow or deny the signup accordingly.
- For `user.created` events, logs the new user, which you can extend for analytics or other side effects.

## Expose and register the webhook

Managed Better Auth requires a public HTTPS URL to deliver webhooks. Use **ngrok** to expose your local Next.js server.

1. Start your Next.js development server:
   ```bash
   npm run dev
   ```
2. In a new terminal, start ngrok on port 3000:
   ```bash
   ngrok http 3000
   ```
   _Note the forwarding URL provided by ngrok (e.g., `https://a1b2c3d4.ngrok.app`)._

Next, register this webhook URL with Managed Better Auth using the Neon API. You can also do this in the Neon Console under **Settings** > **Better Auth** > **Webhooks**. Run the following `curl` command, replacing the placeholders with your API Key, Project ID, Branch ID, and your ngrok URL:

```bash shouldWrap
curl -X PUT "https://console.neon.tech/api/v2/projects/$NEON_PROJECT_ID/branches/$NEON_BRANCH_ID/auth/webhooks" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $NEON_API_KEY" \
  -d '{
    "enabled": true,
    "webhook_url": "https://a1b2c3d4.ngrok.app/api/webhooks/neon",
    "enabled_events": ["send.otp", "send.magic_link", "user.before_create", "user.created"]
  }'
```

If successful, the API returns your updated configuration as JSON.

```json
{
    "enabled":true,
    "webhook_url":"https://a1b2c3d4.ngrok.app/api/webhooks/neon",
    "enabled_events":["send.otp","send.magic_link","user.before_create","user.created"],
    "timeout_seconds":5
}
```

## Test the complete flow

With the webhook active and your Next.js app running, test the full authentication flow, including the blocking logic and custom OTP/magic link delivery.

1. **Test the blocking logic:**
   - Open your browser to `http://localhost:3000`.
   - In the Sign Up form, try to register with `testuser@spam.com` and a random password.
   - **Result:** Managed Better Auth halts the signup. The UI immediately displays the error you defined in your webhook: _"Signups from this domain are not allowed. Please use a work email."_
     ![Blocked Signup](https://cdn.neonapi.io/public/guides/neon-auth-webhooks-nextjs-blocked-signup.png)

2. **Test custom OTP and magic link delivery:**
   - Sign up using a valid email.
   - Sign out and either click on "Sign In with Email Code" or click "Forgot your password?".
   - **Result:** Instead of receiving a default email from Neon, you receive the React Email template you designed. OTP flows trigger `send.otp`, and if you choose "Send reset link" in password reset, Neon triggers `send.magic_link` and your webhook delivers the custom link email. Resend sends appear on the Resend [Emails](https://resend.com/emails) page.

</Steps>

## Optional: Send with Resend Templates

[Resend Templates](https://resend.com/docs/dashboard/templates/introduction) store your emails in Resend, so anyone on your team can edit them in the Resend visual editor without a deploy. You can upload the React Email components from this guide as templates, then send each email by its template alias.

<Steps>

## Upload the templates

Create `scripts/upload-resend-templates.ts`. It renders each component with a `{{{CODE}}}` or `{{{URL}}}` placeholder, creates a template with the alias and subject from `RESEND_EMAILS`, and publishes it:

```typescript filename="scripts/upload-resend-templates.ts"
import { Resend } from 'resend';
import { RESEND_EMAILS } from '../lib/email';

const resend = new Resend(process.env.RESEND_API_KEY);

async function main() {
    for (const email of Object.values(RESEND_EMAILS)) {
        const { data, error } = await resend.templates
            .create({
                name: email.template,
                alias: email.template,
                subject: email.subject,
                react: email.render(`{{{${email.variable}}}}`),
                variables: [{ key: email.variable, type: 'string' }],
            })
            .publish();
        if (error) throw new Error(`${email.template}: ${error.message}`);
        console.log(`Published ${email.template} (${data.id})`);
    }
}

main();
```

Run it once with `tsx`, which loads your Resend key from `.env.local`:

```bash
npm install -D tsx
npx tsx --env-file=.env.local scripts/upload-resend-templates.ts
```

The templates appear on the Resend [Templates](https://resend.com/templates) page, where you can edit and publish new versions. An alias can belong to only one template, so if you run the script again, delete the old templates first.

## Send by template alias

In `lib/email.ts`, replace the `resend.emails.send` call in `send` with one that names the template and fills its variable:

```typescript filename="lib/email.ts"
const { error } = await resend.emails.send({
    from: process.env.EMAIL_FROM!,
    to: user.email,
    template: { id: email.template, variables: { [email.variable]: value } },
});
```

When you send with a template, you can't also pass `react`, `html`, or `text`, and the subject comes from the template. If you pass `subject`, it replaces the template's subject.

</Steps>

## Optional: Send OTPs via SMS

The example above delivers email. To send OTPs via SMS or WhatsApp instead, change the delivery code in the handler.

First, install the Twilio SDK in your project:

```bash
npm install twilio
```

Then, replace `sendOtp` in `lib/email.ts` to send an SMS instead of an email. Here's an example of how to do this with Twilio:

```typescript shouldWrap
import twilio from 'twilio';

const twilioClient = twilio(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN);

export async function sendOtp(eventData: any, user: any) {
    const { otp_code } = eventData;
    await twilioClient.messages.create({
        body: `Your App verification code is: ${otp_code}. Do not share this with anyone.`,
        from: process.env.TWILIO_PHONE_NUMBER,
        to: USER_PHONE_NUMBER
    });
}
```

You can integrate WhatsApp or other channels supported by Twilio or your chosen provider the same way, and log these events to a CRM or analytics platform.

## Deploy to production

When you're ready to go live:

1. Deploy your app to a hosting platform like Vercel, Netlify, or AWS.
2. Ensure you configure your environment variables (`RESEND_API_KEY`, `EMAIL_FROM`, `NEON_AUTH_COOKIE_SECRET`, etc.) in your hosting provider's dashboard.
3. Update your webhook URL in Managed Better Auth. Run the `curl` command from [Expose and register the webhook](#expose-and-register-the-webhook) again, replacing the ngrok URL with your new production URL (e.g., `https://yourdomain.com/api/webhooks/neon`).

<Admonition type="important">
**Fail-closed behavior:** The `user.before_create` event is a blocking event. If your webhook endpoint goes down or keeps returning errors in production, **all new sign-ups fail**. Blocking deliveries get up to 3 attempts (1 initial plus 2 retries) within a 15-second global timeout, so keep response times well under your configured `timeout_seconds`. For non-blocking events like `user.created`, return `200 OK` immediately and process the event asynchronously.
</Admonition>

## Source code

The complete source code for a Next.js application implementing these webhooks is available on GitHub.

<DetailIconCards>
<a href="https://github.com/dhanushreddy291/neon-webhooks-demo" description="Complete source code for handling Managed Better Auth Webhooks using Next.js and Resend." icon="github">Managed Better Auth webhooks Next.js demo</a>
</DetailIconCards>

## Resources

- [Managed Better Auth webhooks reference](/docs/auth/guides/webhooks)
- [Managed Better Auth UI components](/docs/auth/reference/ui-components)
- [Send email with Resend](/docs/guides/resend)
- [React Email documentation](https://react.email/docs/introduction)
