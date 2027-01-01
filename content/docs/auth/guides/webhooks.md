---
title: Webhooks
subtitle: Handle authentication events with custom server logic
summary: >-
  Managed Better Auth webhooks send HTTP POST requests to your server when authentication
  events occur, letting you replace the built-in email provider with custom
  delivery channels (SMS, WhatsApp, custom email) and intercept user signups
  before they are written to the database. Use this page when you need to
  override OTP or magic link delivery, block signups by domain, or sync new
  users to external systems. Webhooks support events including send.otp,
  send.magic_link, user.before_create, user.created,
  organization.invitation.created, organization.invitation.accepted, and
  phone_number.verified, use EdDSA Ed25519 detached JWS signatures for
  verification, and retry blocking events within a global timeout.
enableTableOfContents: true
updatedOn: '2026-12-27T14:26:50.718Z'
---

Managed Better Auth webhooks send HTTP POST requests to your server when authentication events occur.

By default, Managed Better Auth handles OTP and magic link delivery through its built-in email provider. Webhooks let you replace this with your own delivery channels (SMS, custom email templates, WhatsApp) so you control how verification messages reach your users. Webhooks also let you hook into the user creation lifecycle to validate signups before they happen or sync new user data to external systems like CRMs and analytics platforms.

For a quick overview of available email customization options, check out [Customize emails](/docs/auth/guides/customize-emails).

For a step-by-step Next.js walkthrough that implements signature verification, custom OTP and magic link emails with Resend, blocking signups by email domain, optional SMS delivery, and local testing with ngrok, see [Customizing Managed Better Auth with Webhooks](https://neon.com/guides/neon-auth-webhooks-nextjs).

## Supported events

| Event                              | Type         | Trigger                                                                    | Use case                                                                  |
| ---------------------------------- | ------------ | -------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| `send.otp`                         | Blocking     | OTP code needs delivery                                                    | Custom OTP delivery via SMS or email service                              |
| `send.magic_link`                  | Blocking     | Magic link, email verification link, or password reset link needs delivery | Custom link delivery via any channel                                      |
| `user.before_create`               | Blocking     | User attempts to sign up (before database write)                           | Signup validation, allowlists, user data enrichment                       |
| `user.created`                     | Non-blocking | User created in the database                                               | Sync to CRM, analytics, post-signup workflows                             |
| `phone_number.verified`            | Non-blocking | User successfully verified a phone number                                  | Post-verification workflows for phone OTP sign-in or phone number linking |
| `organization.invitation.created`  | Non-blocking | An organization invitation is created                                      | Custom invitation emails, audit logging, sync with external systems       |
| `organization.invitation.accepted` | Non-blocking | A user accepts an organization invitation and becomes a member             | Provision resources, update permissions, post-acceptance workflows        |

**Blocking** events pause the auth flow until your server responds (or the timeout expires). **Non-blocking** events are fire-and-forget; failures do not affect the user.

When you subscribe to `send.otp` or `send.magic_link`, Managed Better Auth skips its built-in email delivery for that event. Your webhook handler is responsible for delivering the code or link.

## Configure webhooks

Configure webhooks per project and branch using the Neon Console, CLI, or API. Your webhook URL must use HTTPS protocol. See the API reference for [Get webhook configuration](/docs/reference/api/auth/get-neon-auth-webhook-config) and [Update webhook configuration](/docs/reference/api/auth/update-neon-auth-webhook-config).

```bash
PUT /projects/{project_id}/branches/{branch_id}/auth/webhooks
GET /projects/{project_id}/branches/{branch_id}/auth/webhooks
```

Both endpoints use the following fields:

| Field             | Type               | Description                                                                                                                                                                                      |
| ----------------- | ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `enabled`         | boolean (required) | Enable or disable webhook delivery                                                                                                                                                               |
| `webhook_url`     | string             | HTTPS endpoint to receive webhook POST requests                                                                                                                                                  |
| `enabled_events`  | string[]           | Event types to subscribe to: `send.otp`, `send.magic_link`, `user.before_create`, `user.created`, `phone_number.verified`, `organization.invitation.created`, `organization.invitation.accepted` |
| `timeout_seconds` | integer (1-10)     | Per-attempt timeout in seconds. Default: 5. Total delivery time across all attempts is capped at 15 seconds. See [Retry behavior](#retry-behavior).                                              |

### Webhook URL requirements

Managed Better Auth validates `webhook_url` when you configure webhooks to reduce SSRF risk. Your URL must meet these rules:

- **HTTPS only** — HTTP URLs are rejected.
- **Hostname required** — Use a domain name (for example `https://your-app.com/webhooks/neon-auth`). Raw IP addresses (for example `https://93.184.216.34/webhook`) are rejected, including public IPs.
- **No internal targets** — Localhost, private IP addresses, link-local addresses (including cloud metadata endpoints), and encoded IP bypass formats (octal, decimal, hex) are blocked.
- **No redirects** — Webhook delivery does not follow HTTP `3xx` redirects. Configure the final HTTPS endpoint directly.
- **No other Neon-hosted domains:** Hostnames under `neon.tech` and `neon.com` are rejected with `Webhook URL cannot target Neon infrastructure`. The one exception is a [Neon Function](/docs/compute/functions/overview) invocation URL, which has the form `https://br-<branch>-<slug>.compute.c-<N>.<region>.aws.neon.tech/<path>` and is accepted as long as it has no explicit port. See [Use a Neon Function as the receiver](#use-a-neon-function-as-the-receiver).
- **DNS pinning during delivery** — Managed Better Auth validates the hostname's resolved IP addresses and only connects to that validated set. If DNS later resolves the same hostname to a different IP during delivery, the delivery is blocked as a DNS rebinding attempt.

Digit-prefixed domains such as `1password.com` are allowed. If configuration fails validation, the API returns an error with code `INVALID_WEBHOOK_URL_FORMAT`.

<Admonition type="warning" title="Internal webhook targets are not supported">
Webhook endpoints that point at private networks, localhost, cloud metadata services, raw IP literals, or endpoints reached only after a redirect are rejected or blocked during delivery. If an existing webhook depended on an internal target, move it behind a public HTTPS hostname before enabling Managed Better Auth webhooks.
</Admonition>

### Set or update configuration

<Tabs labels={["Console", "CLI", "API"]}>

<TabItem>

In the Neon Console, go to **Settings** > **Better Auth** > **Webhooks** to enable webhook delivery, set the **Webhook URL** (an HTTPS endpoint; see [Webhook URL requirements](#webhook-url-requirements)), choose which events to send, and set the per-attempt timeout in seconds (1-10, default 5). Save to apply.

</TabItem>

<TabItem>

```bash shouldWrap
neon neon-auth config webhook update --enabled --url https://your-app.com/webhooks/neon-auth --enabled-events user.created --timeout 5
```

</TabItem>

<TabItem>

```bash
curl -X PUT "https://console.neon.tech/api/v2/projects/{project_id}/branches/{branch_id}/auth/webhooks" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $NEON_API_KEY" \
  -d '{
    "enabled": true,
    "webhook_url": "https://your-app.com/webhooks/neon-auth",
    "enabled_events": ["send.otp", "send.magic_link", "user.before_create", "user.created", "phone_number.verified", "organization.invitation.created", "organization.invitation.accepted"],
    "timeout_seconds": 5
  }'
```

</TabItem>

</Tabs>

### Get current configuration

<Tabs labels={["Console", "CLI", "API"]}>

<TabItem>

View the current webhook configuration under **Settings** > **Better Auth** > **Webhooks** in the Neon Console.

</TabItem>

<TabItem>

```bash
neon neon-auth config webhook get
```

</TabItem>

<TabItem>

```bash
curl "https://console.neon.tech/api/v2/projects/{project_id}/branches/{branch_id}/auth/webhooks" \
  -H "Authorization: Bearer $NEON_API_KEY"
```

</TabItem>

</Tabs>

Both endpoints return the configuration in the same format:

```json
{
  "enabled": true,
  "webhook_url": "https://your-app.com/webhooks/neon-auth",
  "enabled_events": [
    "send.otp",
    "send.magic_link",
    "user.before_create",
    "user.created",
    "phone_number.verified",
    "organization.invitation.created",
    "organization.invitation.accepted"
  ],
  "timeout_seconds": 5
}
```

### Delete a webhook

To delete a webhook and stop receiving authentication events, update your configuration by setting the `enabled` field to `false` using the update endpoint. This disables the webhook and resumes Managed Better Auth's default delivery behavior for all events.

```bash
curl -X PUT "https://console.neon.tech/api/v2/projects/{project_id}/branches/{branch_id}/auth/webhooks" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $NEON_API_KEY" \
  -d '{
    "enabled": false
  }'
```

## Payload structure

All events share a common JSON envelope:

```json
{
  "event_id": "550e8400-e29b-41d4-a716-446655440000",
  "event_type": "send.otp",
  "timestamp": "2026-02-23T12:00:00.000Z",
  "context": {
    "endpoint_id": "ep-cool-sound-12345678",
    "project_name": "My SaaS App"
  },
  "user": {
    "id": "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
    "email": "user@example.com",
    "name": "Jane Smith",
    "email_verified": false,
    "created_at": "2026-02-23T12:00:00.000Z"
  },
  "event_data": {
    "otp_code": "123456",
    "otp_type": "sign-in",
    "expires_at": "2026-02-23T12:05:00.000Z",
    "ip_address": "192.0.2.1",
    "user_agent": "Mozilla/5.0"
  }
}
```

The `user` object uses a fixed allowlist. Fields are optional and vary by event; fields that are not present are omitted. Available fields: `id`, `name`, `email`, `image`, `role`, `banned`, `email_verified`, `phone_number`, `phone_number_verified`, `created_at`, `updated_at`, `ban_reason`, `ban_expires`, `two_factor_enabled`, `is_anonymous`. Managed Better Auth drops any user fields outside this allowlist, including new Better Auth or plugin fields that have not been explicitly added to the webhook contract.

### `send.otp` event data

| Field                 | Type               | Description                                                                                                                                                      |
| --------------------- | ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `otp_code`            | string             | 6-digit OTP code                                                                                                                                                 |
| `otp_type`            | string             | `"sign-in"`, `"email-verification"`, `"forget-password"`, or `"phone-number"` (SMS codes from the [Phone Number plugin](/docs/auth/guides/plugins/phone-number)) |
| `delivery_preference` | string (optional)  | `"email"` or `"sms"`                                                                                                                                             |
| `user_exists`         | boolean (optional) | Whether an account exists for the recipient. Omitted for SMS OTPs (`delivery_preference: "sms"`) and when the lookup fails.                                      |
| `expires_at`          | ISO datetime       | Expiry time                                                                                                                                                      |
| `ip_address`          | string             | Requester's IP address                                                                                                                                           |
| `user_agent`          | string             | Requester's user agent                                                                                                                                           |

`send.otp` fires for first-time sign-ins too. Email OTP sign-in creates the account when the code is verified, so when a new user requests a code there is no account yet: `user` contains only `email` (lowercased) and `event_data.user_exists` is `false`. For an existing account, `user` carries the full allowlisted user and `user_exists` is `true`. Don't rely on `user.id` or `user.name` for `sign-in` codes.

```json
{
  "event_type": "send.otp",
  "user": { "email": "new.user@example.com" },
  "event_data": {
    "otp_code": "123456",
    "otp_type": "sign-in",
    "user_exists": false,
    "expires_at": "2026-02-23T12:05:00.000Z",
    "ip_address": "192.0.2.1",
    "user_agent": "Mozilla/5.0"
  }
}
```

If sign-up is disabled in your project's email and password settings, a `sign-in` code request for an email with no account returns the same `200` as a request for an existing account, but no email is sent and no webhook fires. Verifying any code for that email then fails with `INVALID_OTP`. The identical response keeps the request from revealing which emails have accounts.

When `delivery_preference` is `"sms"`, the event is fired by the [Phone Number plugin](/docs/auth/guides/plugins/phone-number). Your handler is responsible for delivering the OTP through your SMS provider. Because Managed Better Auth does not deliver SMS, a subscribed `send.otp` webhook is a hard requirement for the Phone Number plugin.

### `send.magic_link` event data

| Field        | Type         | Description                                                 |
| ------------ | ------------ | ----------------------------------------------------------- |
| `link_type`  | string       | `"sign-in"`, `"email-verification"`, or `"forget-password"` |
| `link_url`   | string       | Full verification URL with embedded token                   |
| `token`      | string       | Raw token for building custom redirect URLs                 |
| `expires_at` | ISO datetime | Expiry time                                                 |
| `ip_address` | string       | Requester's IP address                                      |
| `user_agent` | string       | Requester's user agent                                      |

The `"sign-in"` link type is sent when a user signs in via the [Magic Link plugin](/docs/auth/guides/plugins/magic-link). Magic links do not include a `delivery_preference` field. Your webhook handler determines the delivery channel.

### `user.before_create` and `user.created` event data

These events fire only when a new user record is created in the database. They do not fire on subsequent sign-ins, including returning OAuth users.

| Field           | Type   | Description                                                                                  |
| --------------- | ------ | -------------------------------------------------------------------------------------------- |
| `auth_provider` | string | `"credential"`, `"google"`, `"github"`, `"vercel"`, `"microsoft"`, `"apple"`, or `"discord"` |
| `ip_address`    | string | Requester's IP address                                                                       |
| `user_agent`    | string | Requester's user agent                                                                       |

If sign-up metadata is present and passes validation, it is included as `event_data.signup_metadata`. To limit payload size and prevent oversized egress, Managed Better Auth only includes `signup_metadata` when it is a plain object, serializes to at most 10 KiB of UTF-8 JSON, and is nested no more than 5 levels deep. Oversized, too-deep, array, or primitive metadata is dropped from the webhook payload.

### Populating signup_metadata from the client

Client-supplied `signup_metadata` is not currently supported for email/password signup. The `signUp.email()` method accepts only `email`, `password`, `name`, `image`, `callbackURL`, and `rememberMe`. Any extra fields are ignored and will not appear in the webhook payload.

For invitation-code validation at the `user.before_create` stage, validate the code on your server before calling `signUp.email()`.

For OAuth signup (`signIn.social`), `auth_provider` in `user.before_create` currently reports `"credential"` regardless of the OAuth provider used.

### `phone_number.verified` event data

Fires non-blocking after a user successfully verifies a phone number via the [Phone Number plugin](/docs/auth/guides/plugins/phone-number). The `user` object includes the full user context, including `phone_number` and `phone_number_verified`.

| Field             | Type    | Description                                                                       |
| ----------------- | ------- | --------------------------------------------------------------------------------- |
| `phone_number`    | string  | The phone number that was verified, in E.164 format (for example, `+15551234567`) |
| `is_phone_update` | boolean | Reserved for future use; currently always `false`                                 |
| `ip_address`      | string  | Requester's IP address                                                            |
| `user_agent`      | string  | Requester's user agent                                                            |

### `organization.invitation.created` event data

Fires non-blocking when an organization invitation is created, via the [Organization plugin](/docs/auth/guides/plugins/organization).

The top-level `user` object contains the **inviter**, not the invitee. Because the inviter isn't the subject of the event, this object is limited to `id`, `name`, and `email` rather than the full user allowlist described above. The same reduced object is repeated at `event_data.inviter` for convenience. The invitee's email is available in `event_data.invitee_email`.

| Field               | Type         | Description                                                   |
| ------------------- | ------------ | ------------------------------------------------------------- |
| `invitation_id`     | string       | Unique ID of the invitation                                   |
| `organization_id`   | string       | ID of the organization the invitation is for                  |
| `organization_name` | string       | Name of the organization                                      |
| `organization_slug` | string       | Slug of the organization                                      |
| `invitee_email`     | string       | Email address of the invited user                             |
| `role`              | string       | Role assigned to the invitee                                  |
| `expires_at`        | ISO datetime | Invitation expiry time                                        |
| `inviter`           | object       | `id`, `name`, and `email` of the user who sent the invitation |
| `invitee`           | object       | `email` of the invited user                                   |

### `organization.invitation.accepted` event data

Fires non-blocking after a user accepts an organization invitation and becomes a member, via the [Organization plugin](/docs/auth/guides/plugins/organization). The `user` object contains the full user context for the person who accepted the invitation. `event_data.invitee` repeats the same person as a reduced `id`, `name`, `email` object.

| Field               | Type   | Description                                                       |
| ------------------- | ------ | ----------------------------------------------------------------- |
| `invitation_id`     | string | Unique ID of the invitation                                       |
| `organization_id`   | string | ID of the organization the user joined                            |
| `organization_name` | string | Name of the organization                                          |
| `organization_slug` | string | Slug of the organization                                          |
| `role`              | string | Role assigned to the new member                                   |
| `member_id`         | string | ID of the new organization membership record                      |
| `invitee`           | object | `id`, `name`, and `email` of the user who accepted the invitation |

## Signature verification

Managed Better Auth uses asymmetric EdDSA (Ed25519) signatures with detached JWS, so key rotation does not require reconfiguring your endpoint. Verify signatures before processing webhooks.

### Request headers

Read these headers on each webhook request:

| Header                              | Description                                    | Deprecated equivalent     |
| ----------------------------------- | ---------------------------------------------- | ------------------------- |
| `Neon-Better-Auth-Signature`        | Detached JWS signature (`header..signature`)   | `X-Neon-Signature`        |
| `Neon-Better-Auth-Signature-Kid`    | Key ID for looking up the public key from JWKS | `X-Neon-Signature-Kid`    |
| `Neon-Better-Auth-Timestamp`        | Unix timestamp in milliseconds                 | `X-Neon-Timestamp`        |
| `Neon-Better-Auth-Event-Type`       | Event type (for example, `user.created`)       | `X-Neon-Event-Type`       |
| `Neon-Better-Auth-Event-Id`         | Unique event UUID                              | `X-Neon-Event-Id`         |
| `Neon-Better-Auth-Delivery-Attempt` | Attempt number: 1, 2, or 3                     | `X-Neon-Delivery-Attempt` |

Managed Better Auth still sends the `X-Neon-*` headers with identical values, but they are deprecated. Some proxies strip `X-Neon-*` request headers, and Neon Functions is one of them, so a function never sees the `X-Neon-*` set. Read all six headers from one set. Never combine a signature from one set with a key ID or timestamp from the other.

Example incoming webhook request:

```http
POST /webhooks/neon-auth HTTP/1.1
Content-Type: application/json
Neon-Better-Auth-Signature: eyJhbGciOiJFZERTQSIsInR5cCI6IkpXUyIsImtpZCI6IjAxZGVjNTJiIn0..MEUCIQDZ8Qs
Neon-Better-Auth-Signature-Kid: 01dec52b-4666-40f7-87ed-6423552eecaf
Neon-Better-Auth-Timestamp: 1740312000000
Neon-Better-Auth-Event-Type: send.otp
Neon-Better-Auth-Event-Id: 550e8400-e29b-41d4-a716-446655440000
Neon-Better-Auth-Delivery-Attempt: 1

{"event_id":"550e8400-e29b-41d4-a716-446655440000","event_type":"send.otp",...}
```

### Verification steps

1. Fetch your JWKS from `<NEON_AUTH_BASE_URL>/.well-known/jwks.json`, where `<NEON_AUTH_BASE_URL>` is your Managed Better Auth base URL. Find the key where `kid` matches the `Neon-Better-Auth-Signature-Kid` header.
2. Parse the detached JWS from `Neon-Better-Auth-Signature`. The format is `header..signature` (empty middle section).
3. Reconstruct the signing input using standard JWS with double base64url encoding, where `timestamp` is the `Neon-Better-Auth-Timestamp` value:
   - `payloadB64 = base64url(rawRequestBody)`
   - `signaturePayload = timestamp + "." + payloadB64`
   - `signaturePayloadB64 = base64url(signaturePayload)`
   - `signingInput = header + "." + signaturePayloadB64`
4. Verify the Ed25519 signature against the signing input using the public key.

The double base64url encoding occurs because the timestamp is bound into the JWS payload per RFC 7515 Compact Serialization.

### Idempotency and additional checks

Retries send the same `Neon-Better-Auth-Event-Id`. Your endpoint should track this value and return the same response for duplicate deliveries. This is especially important for `user.before_create`, where a lost response triggers a retry with the same event.

Consider rejecting requests where `Neon-Better-Auth-Timestamp` is more than 5 minutes old to prevent replay attacks.

### Node.js example

The helper reads your Managed Better Auth base URL from `NEON_AUTH_BASE_URL`. A [Neon Function](#use-a-neon-function-as-the-receiver) gets this variable injected. On any other host, set it yourself to the same value `neon env pull` writes for your branch.

```javascript filename="verify-webhook.js"
import crypto from 'node:crypto';

export async function verifyWebhook(rawBody, headers) {
  const signature = headers['neon-better-auth-signature'];
  const kid = headers['neon-better-auth-signature-kid'];
  const timestamp = headers['neon-better-auth-timestamp'];
  if (!signature || !kid || !timestamp) throw new Error('Missing Neon-Better-Auth-* headers');

  // 1. Fetch JWKS and find the matching key
  const res = await fetch(`${process.env.NEON_AUTH_BASE_URL}/.well-known/jwks.json`);
  const jwks = await res.json();
  const jwk = jwks.keys.find((k) => k.kid === kid);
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

  // 6. Check timestamp freshness (recommended)
  const ageMs = Date.now() - parseInt(timestamp, 10);
  if (ageMs > 5 * 60 * 1000) throw new Error('Webhook timestamp too old');

  return JSON.parse(rawBody);
}
```

<Admonition type="important">
Preserve the raw request body before JSON parsing. If your framework parses the body automatically, save the raw bytes first. Re-serialized JSON may differ from the original bytes and cause signature verification to fail.
</Admonition>

**Next.js App Router example:**

```javascript
// app/webhooks/neon-auth/route.js
export async function POST(request) {
  const rawBody = await request.text();
  const payload = await verifyWebhook(
    rawBody,
    Object.fromEntries(request.headers)
  );
  // process payload
  return Response.json({ allowed: true });
}
```

<Admonition type="tip">
In production, cache the JWKS response and refresh it when you encounter an unknown key ID. Rate-limit refresh attempts to avoid excessive requests to the JWKS endpoint.
</Admonition>

### Request the JWKS before the first sign-up

On a new branch, the webhook for the first email and password sign-up can fail verification: your receiver's `verifyWebhook` helper throws `Key <kid> not found in JWKS`. A `401` from your receiver [isn't retried](#retry-behavior), and retries after a `5xx` fail the same way, so the user never gets the first code or link. With `user.before_create`, the sign-up is rejected.

To avoid this, request the JWKS once per branch, after you enable Managed Better Auth and before the first sign-up. For example, add this to your deploy script, with `NEON_AUTH_BASE_URL` set to the value `neon env pull` writes for your branch:

```bash filename="Terminal" shouldWrap
curl -fsS "$NEON_AUTH_BASE_URL/.well-known/jwks.json" > /dev/null
```

If the first code was already lost, request a new one for the same address. If the sign-up was rejected, sign up again.

### Use a Neon Function as the receiver

A [Neon Function](/docs/compute/functions/overview) on the same branch can receive webhooks. Configure the function's invocation URL (`https://br-<branch>-<slug>.compute.c-<N>.<region>.aws.neon.tech/<path>`, shown by `neon functions get <slug>`) as the webhook URL. It is the only Neon-hosted URL the [URL rules](#webhook-url-requirements) accept.

Neon strips `X-Neon-*` request headers before they reach a function, so the function sees only the `Neon-Better-Auth-*` set. When Managed Better Auth is enabled on the branch, the function also gets `NEON_AUTH_BASE_URL` injected at runtime (see [Functions environment variables](/docs/compute/functions/environment-variables)), which is the variable `verifyWebhook` reads for the JWKS fetch. Before the first sign-up, [request the JWKS once](#request-the-jwks-before-the-first-sign-up). Nothing else needs configuring.

Save the [Node.js example](#nodejs-example) as `functions/verify-webhook.js` next to the handler. `neon functions deploy` bundles the import with esbuild.

```ts filename="functions/neon-auth-webhook.ts"
import { verifyWebhook } from './verify-webhook';

const handler = {
  async fetch(request: Request) {
    const rawBody = await request.text();
    let event;
    try {
      event = await verifyWebhook(rawBody, Object.fromEntries(request.headers));
    } catch {
      return new Response('Invalid signature', { status: 401 });
    }

    if (event.event_type === 'send.otp') {
      // send event.event_data.otp_code to event.user.email through your email provider
    }

    return new Response(null, { status: 200 });
  },
};

export default handler;
```

`Object.fromEntries(request.headers)` yields lowercase header names, which is what `verifyWebhook` looks up. `request.text()` returns the raw body bytes the signature was computed over, so don't parse the body before verifying.

```bash shouldWrap
neon functions deploy authhook --src functions/neon-auth-webhook.ts
neon neon-auth config webhook update --enabled --url "$(neon functions get authhook -o json | jq -r .invocation_url)" --enabled-events send.otp
```

## Expected responses

Webhook responses must not exceed 10KB.

### `send.otp` and `send.magic_link`

Return any 2xx status code. The response body is ignored.

If all 3 delivery attempts fail or the 15-second global timeout expires, the code or link isn't delivered. What the user's request returns depends on the flow:

| Flow                    | Request returns                           |
| ----------------------- | ----------------------------------------- |
| Magic link sign-in      | `502` with code `WEBHOOK_DELIVERY_FAILED` |
| Email code (`send.otp`) | `200`                                     |
| Password reset link     | `200`                                     |

For email codes and password reset links, the request reports success even though nothing was sent. This is deliberate: a failure response would reveal which emails have accounts. Log and monitor deliveries on your receiver, since the caller gets no signal.

### `user.before_create`

Return a 2xx status code with a JSON body.

**Allow signup:**

```json
{
  "allowed": true
}
```

**Reject signup:**

```json
{
  "allowed": false,
  "error_message": "Signups from this domain are not allowed.",
  "error_code": "DOMAIN_BLOCKED"
}
```

| Field           | Type               | Description                                        |
| --------------- | ------------------ | -------------------------------------------------- |
| `allowed`       | boolean (required) | Whether to permit user creation                    |
| `error_message` | string (optional)  | User-facing rejection message (max 500 characters) |
| `error_code`    | string (optional)  | Machine-readable code for client-side handling     |

If the webhook fails or returns an invalid response, signup is rejected. This fail-closed behavior prevents bypassing your validation logic.

The status code and `code` of a rejected email and password sign-up (`POST /sign-up/email`) tell you where it stopped:

| Cause                                                                                                                                                                                                                                                                                          | Response                                                                    |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| Email and password authentication is off (`enabled: false`) or sign-up is disabled (`disable_sign_up: true`) in the [email and password configuration](/docs/reference/api/auth/update-neon-auth-email-and-password-config). Email sign-up needs `enabled: true` and `disable_sign_up: false`. | `400` with code `EMAIL_PASSWORD_SIGN_UP_DISABLED`; the webhook isn't called |
| The webhook failed or returned an invalid response                                                                                                                                                                                                                                             | `502` with code `WEBHOOK_DELIVERY_FAILED`                                   |

<Admonition type="important">
If your webhook endpoint is unreachable, all signups fail. Monitor your endpoint availability and keep response times well under the configured timeout to leave room for network latency and retries.
</Admonition>

### `user.created`

Return any 2xx status code. The response body is ignored.

This event is non-blocking. Failures are logged but do not affect the user creation. Return 200 immediately and process the event asynchronously (for example, via a job queue). This prevents timeouts under load.

## Sync users to your own tables

To keep a `public.profiles` table in step with Managed Better Auth users, subscribe to `user.created` and insert a row when the event arrives. Managed Better Auth manages the `neon_auth` schema, so you can read and reference its tables but not add triggers to them or alter them.

```javascript
// app/webhooks/neon-auth/route.js
import { sql } from '@/lib/db';

export async function POST(request) {
  const rawBody = await request.text();
  const event = await verifyWebhook(rawBody, Object.fromEntries(request.headers));

  if (event.event_type === 'user.created') {
    await sql`
      INSERT INTO public.profiles (id, display_name)
      VALUES (${event.user.id}, ${event.user.name})
      ON CONFLICT (id) DO NOTHING
    `;
  }

  return new Response(null, { status: 200 });
}
```

`verifyWebhook` is the function from the [Node.js example](#nodejs-example). The `ON CONFLICT` clause makes retries and duplicate deliveries safe.

`user.created` is non-blocking, so the profile row can appear shortly after sign-up rather than in the same request. If your app needs the row immediately, insert it from the application right after sign-up instead. Webhooks have no update or delete events today, so changes to a user after creation don't reach your table. Deletes can cascade if `profiles.id` references `neon_auth.user ON DELETE CASCADE`.

## Retry behavior

Because blocking events pause the user's auth flow, retries happen immediately rather than using exponential backoff. The user cannot wait minutes for a retry.

The 15-second global timeout runs from the start of the first attempt. Each attempt uses the lesser of `timeout_seconds` or the remaining global time. If earlier attempts consume the budget, later attempts get reduced timeouts or are skipped.

| Property       | Value                                                                                        |
| -------------- | -------------------------------------------------------------------------------------------- |
| Max attempts   | 3 (1 initial + 2 retries, no backoff)                                                        |
| Global timeout | 15 seconds across all attempts                                                               |
| Retryable      | 5xx, 429, 408, network errors (ECONNREFUSED, ETIMEDOUT, ECONNRESET, ENOTFOUND, ECONNABORTED) |
| Non-retryable  | 4xx (except 408 and 429)                                                                     |

## Testing and debugging

Managed Better Auth does not currently support test events, event logs, or redelivery. To test webhooks during development, expose a local server using a tunneling tool (for example, [ngrok](https://ngrok.com/) or the [Hookdeck CLI](https://hookdeck.com/docs/cli)) and configure the tunnel's **HTTPS hostname** as your webhook URL, or inspect incoming payloads without running a server using a temporary HTTPS endpoint such as [Hookdeck Inspect](https://inspect.hookdeck.com/webhooks/neon) or [Webhook.site](https://webhook.site). Managed Better Auth rejects localhost, private IP addresses, and raw IP literals. See [Webhook URL requirements](#webhook-url-requirements).

<NeedHelp/>
