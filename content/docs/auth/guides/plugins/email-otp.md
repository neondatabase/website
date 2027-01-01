---
title: Email OTP
subtitle: Sign in and verify email addresses with one-time passwords
summary: >-
  Managed Better Auth Email OTP delivers one-time passwords by email for passwordless
  sign-in, password reset, and email verification without requiring manual
  installation of the Better Auth plugin. Use this page to implement these
  flows via Neon SDK methods or with Better Auth UI's Email OTP plugin
  (`emailOtpPlugin()`) for pre-built UI components. OTP codes are time-limited
  and rate-limited (exceeding attempts returns `TOO_MANY_ATTEMPTS`), and
  production deployments require a dedicated SMTP provider.
enableTableOfContents: true
redirectFrom:
  - /docs/auth/guides/email-otp
updatedOn: '2027-01-01T14:26:39.879Z'
---

Managed Better Auth is built on [Better Auth](https://www.better-auth.com/) and provides full support for Email OTP plugin APIs through the Neon SDK. You do not need to manually install or configure the Better Auth Email OTP plugin.

Email OTP lets users receive a one-time password (OTP) by email and use it to:

- Sign in without a password
- Perform password resets
- Verify their email address (verification codes)

Managed Better Auth UI and Neon SDK are client-side SDKs, so you only invoke their methods. OTP generation and delivery are handled automatically - you do not have direct control over the codes sent to users.

## Prerequisites

- A Neon project with **Auth enabled**
- **Sign-up and Sign-in with Email** configured in your project's **Settings** → **Better Auth**. Both Email OTP and email and password sign-up require **Sign-in with Email**. Turning it off makes all Email OTP endpoints unavailable, including verification codes and OTP password reset. **Sign-up with Email** is also required for new users to register with Email OTP.

  <Admonition type="note" title="Email verification during sign-up">
  To use Email OTP for sign-up verification, enable **Verify at Sign-up** and select **Verification code** under **Verification method**.
  ![Email OTP verification code setting](/docs/auth/email-otp.png)
  </Admonition>

## Use Email OTP with UI components

If you're using [Better Auth UI](/docs/auth/reference/ui-components), add its Email OTP components and pass the plugin to `AuthProvider`. `emailOtpPlugin()` adds OTP sign-in; pass `emailOtpPlugin({ passwordReset: true, emailVerification: true })` to also use codes for password reset and email verification.

```bash
npx shadcn@latest add @better-auth-ui/email-otp
```

```tsx shouldWrap filename="components/providers.tsx"
import { emailOtpPlugin } from '@/lib/auth/email-otp-plugin'; // [!code ++]

<AuthProvider
  authClient={authClient}
  navigate={navigate}
  Link={Link}
  plugins={[emailOtpPlugin()]} // [!code ++]
>
  {children}
</AuthProvider>
```

Add the plugin's views to your auth route's paths with `emailOtpPlugin().viewPaths.auth` from `@better-auth-ui/core/plugins/email-otp`. The UI plugin doesn't change your branch's settings; Email OTP works once **Sign-up and Sign-in with Email** is on (see [Prerequisites](#prerequisites)).

Users can now sign in with Email OTP by selecting the option on the sign-in screen and entering the one-time code sent to their email.

![Email OTP verification](/docs/auth/email-otp-verification.png)

> If you haven't set up Managed Better Auth UI components yet, see the [UI components reference](/docs/auth/reference/ui-components) and the [Next.js](/docs/auth/quick-start/nextjs-api-only) or [React](/docs/auth/quick-start/react) quick start.

## Use Email OTP with SDK methods

You can also implement OTP flows directly using the [Neon SDK](/docs/reference/javascript-sdk).

### Send an OTP

To send an OTP, call `emailOtp.sendVerificationOtp()` and specify a `type`:

- `sign-in` - passwordless sign-in
- `email-verification` - verify an email address

```ts shouldWrap filename="src/send-otp.ts"
import { authClient } from './auth';

export async function sendSignInOtp(email: string) {
  const { error } = await authClient.emailOtp.sendVerificationOtp({ email, type: 'sign-in' });

  if (error) throw error;
}
```

> For more details, see the [Send verification OTP code](/docs/reference/javascript-sdk#auth-sendverificationotp) in Neon SDK.

### Sign in with OTP

After the user receives the code, sign them in using `signIn.emailOtp()`:

```ts shouldWrap filename="src/sign-in-with-otp.ts"
import { authClient } from './auth';

export async function signInWithOtp(email: string, otp: string) {
  const { data, error } = await authClient.signIn.emailOtp({ email, otp });

  if (error) throw error;
  return data;
}
```

> For more details, see the [Sign in with OTP code](/docs/reference/javascript-sdk#auth-signinwithotp) in Neon SDK.

### Verify email with OTP

If your project has email verification enabled with **verification codes**, Managed Better Auth sends an OTP during sign-up.

Once the user enters the code, verify the email address using `emailOtp.verifyEmail()`:

```ts shouldWrap filename="src/verify-email.ts"
import { authClient } from './auth';

export async function verifyEmail(email: string, otp: string) {
  const { data, error } = await authClient.emailOtp.verifyEmail({ email, otp });

  if (error) throw error;
  return data;
}
```

> For more details, see the [Verify email with OTP code](/docs/reference/javascript-sdk#auth-verifyemail) in Neon SDK.

Check out our [Email verification guide](/docs/auth/guides/email-verification) for a complete walkthrough.

### Check an OTP (optional)

If you want to validate an OTP without completing the flow (for example, to check the code before enabling a sensitive UI), you can use `emailOtp.checkVerificationOtp()`:

```ts shouldWrap filename="src/otp.ts"
import { authClient } from './auth';

export async function isOtpValid(email: string, otp: string) {
  const { data, error } = await authClient.emailOtp.checkVerificationOtp({
    email,
    otp,
    type: 'sign-in',
  });

  if (error) throw error;
  return Boolean(data?.success);
}
```

> For more details, see the [Check verification OTP code](/docs/reference/javascript-sdk#auth-checkverificationotp) in Neon SDK.

## Reset Password with OTP

You can also use Email OTP to implement password reset flows. To do this use the `authClient.forgetPassword.emailOtp` method to send a password reset OTP to the user's email address.

```ts shouldWrap filename="src/send-reset-otp.ts"
import { authClient } from './auth';

export async function sendPasswordResetOtp(email: string) {
  const { error } = await authClient.forgetPassword.emailOtp({ email });
  if (error) throw error;
}
```

Once the user receives the OTP, verify it using `authClient.emailOtp.checkVerificationOtp()` with the `type` set to `forget-password`.

```ts shouldWrap filename="src/verify-reset-otp.ts"
import { authClient } from './auth';

export async function verifyPasswordResetOtp(email: string, otp: string) {
  const { data, error } = await authClient.emailOtp.checkVerificationOtp({
    email,
    otp,
    type: 'forget-password',
  });

  if (error) throw error;
  return Boolean(data?.success);
}
```

Finally, reset the user's password using `authClient.emailOtp.resetPassword()`:

```ts shouldWrap filename="src/reset-password.ts"
import { authClient } from './auth';

export async function resetPasswordUsingOtp(email: string, otp: string, newPassword: string) {
  const { data, error } = await authClient.emailOtp.resetPassword({
    email,
    otp,
    password: newPassword,
  });
}
```

To sign the user out of every existing session after an OTP reset, turn on [Revoke sessions on password reset](/docs/auth/guides/password-reset#sign-users-out-after-a-reset).

## Limitations

Email OTP codes are time-limited and rate-limited.

If users exceed the allowed verification attempts, the API returns an error code like `TOO_MANY_ATTEMPTS` and the user must request a new code.

Sign-in with Email OTP creates the account when the code is verified, so it follows the sign-up switch in your project's email and password settings. With sign-up disabled, a `sign-in` code request for an email with no account returns the same `200` as a request for an existing account, but no email is sent and no `send.otp` webhook fires. Verifying any code for that email then fails with `INVALID_OTP`. The identical response keeps the request from revealing which emails have accounts.

If you deliver codes through a [`send.otp` webhook](/docs/auth/guides/webhooks#sendotp-event-data), a delivery failure also returns `200` to the caller, so monitor deliveries on your receiver.

## Email provider configuration

For production environments, we strongly recommend using a dedicated email provider. The default shared SMTP should be used only during development. Refer to the [Email provider configuration guide](/docs/auth/production-checklist#email-provider) for setup instructions.

A custom SMTP provider changes the sender address but still sends Neon's default templates. For full branding control, use webhooks. See [Customize emails](/docs/auth/guides/customize-emails).

<NeedHelp/>
