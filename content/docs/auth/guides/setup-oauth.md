---
title: Set up OAuth
subtitle: Add Google, GitHub, Vercel, Microsoft, Apple, or Discord sign-in to your application
summary: >-
  Managed Better Auth OAuth setup adds Google, GitHub, Vercel, Microsoft, Apple, and
  Discord social sign-in to an application using `signIn.social()`, with Google enabled in
  development via shared keys and the other providers requiring custom OAuth
  app credentials.
  For production, register the provider's authorized redirect URI as
  `{NEON_AUTH_BASE_URL}/callback/{provider}` in each provider's console (not the
  app's callbackURL), and add every callbackURL origin to Managed Better Auth's trusted
  domains allowlist. Because each Neon branch has its own Auth base URL, OAuth
  credentials and redirect URIs must be configured per branch; preview
  deployments can use wildcard trusted domain patterns to cover multiple hosts.
enableTableOfContents: true
redirectFrom:
  - /docs/auth/guides/oauth
updatedOn: '2027-01-01T14:35:00.030Z'
---

OAuth lets users sign in with their Google, GitHub, Vercel, Microsoft, Apple, or Discord account. Managed Better Auth handles the OAuth flow and creates a session after authorization.

These six are the only providers Managed Better Auth supports. Generic OAuth and OpenID Connect (OIDC) providers, such as Kakao or Naver, aren't supported. Neon prioritizes new providers based on demand, so if you need one, let us know on [Discord](https://neon.com/discord).

## Development mode

<Admonition type="important" title="Shared Google keys are for development only">
Don't use the Neon Google client for your production apps. Google sign-in with shared keys is for development and pre-production testing only. Use it only for your own team to build and test your application, not for sign-in by your application's end users. Shared keys use a Google OAuth app that Neon owns, so Google's consent screen shows Neon's name and logo. Before you go live, replace them with your own Google OAuth credentials. See [Production setup](/docs/auth/guides/setup-oauth#production-setup).
</Admonition>

Google OAuth is enabled by default with shared keys (also called shared credentials), so you can test Google sign-in while you build without creating your own OAuth app. In the Neon Console, a provider that uses them shows a **Shared keys** badge. In the Neon CLI, `neon neon-auth oauth-provider list` shows its type as `shared`.

### About shared keys

Shared keys let you add Google sign-in with no setup, using a Google OAuth app that Neon owns. That one app is shared by every project that uses shared keys, including projects belonging to other Neon users. It isn't unique to you.

Because the app belongs to Neon:

- Google's consent screen shows Neon's name and logo, not your app's. Your users are effectively trusting Neon.
- You can't change the app's branding, permission scopes, or Google verification status.
- Other Neon projects use the same keys.
- Neon can rotate or revoke the keys at any time.

An outside website can't use the shared app to capture your users, because Google only ever redirects sign-ins back to Neon, and Neon keeps each project's sign-ins separate. The reason to replace it before launch is trust and control. Real users should see your app on the consent screen, and you should own the credentials.

For production, add your own Google Client ID and secret. See [Replace shared Google keys](#replace-shared-google-keys).

<Admonition type="note">
GitHub, Vercel, Microsoft, Apple, and Discord OAuth require custom credentials and are not available with shared keys. See [Production setup](#production-setup) to configure your own OAuth apps.
</Admonition>

## Sign in with OAuth

Call `signIn.social()` with your provider (`"google"`, `"github"`, `"vercel"`, `"microsoft"`, `"apple"`, or `"discord"`). The SDK sends the user to the provider's sign-in page. After the user authorizes, the provider redirects to Managed Better Auth's OAuth callback route (see [Production setup](#production-setup)), then Managed Better Auth redirects the browser to your **`callbackURL`** (must use a [trusted domain](/docs/auth/guides/configure-domains) in production).

<CodeTabs labels={["Google","GitHub","Vercel","Microsoft","Apple","Discord"]}>

```jsx {6} filename="src/App.jsx"
import { authClient } from './auth';

const handleGoogleSignIn = async () => {
  try {
    await authClient.signIn.social({
      provider: "google",
      callbackURL: window.location.origin,
    });
  } catch (error) {
    console.error("Google sign-in error:", error);
  }
};
```

```jsx {6} filename="src/App.jsx"
import { authClient } from './auth';

const handleGitHubSignIn = async () => {
  try {
    await authClient.signIn.social({
      provider: "github",
      callbackURL: window.location.origin,
    });
  } catch (error) {
    console.error("GitHub sign-in error:", error);
  }
};
```

```jsx {6} filename="src/App.jsx"
import { authClient } from './auth';

const handleVercelSignIn = async () => {
  try {
    await authClient.signIn.social({
      provider: "vercel",
      callbackURL: window.location.origin,
    });
  } catch (error) {
    console.error("Vercel sign-in error:", error);
  }
};
```

```jsx {6} filename="src/App.jsx"
import { authClient } from './auth';

const handleMicrosoftSignIn = async () => {
  try {
    await authClient.signIn.social({
      provider: "microsoft",
      callbackURL: window.location.origin,
    });
  } catch (error) {
    console.error("Microsoft sign-in error:", error);
  }
};
```

```jsx {6} filename="src/App.jsx"
import { authClient } from './auth';

const handleAppleSignIn = async () => {
  try {
    await authClient.signIn.social({
      provider: "apple",
      callbackURL: window.location.origin,
    });
  } catch (error) {
    console.error("Apple sign-in error:", error);
  }
};
```

```jsx {6} filename="src/App.jsx"
import { authClient } from './auth';

const handleDiscordSignIn = async () => {
  try {
    await authClient.signIn.social({
      provider: "discord",
      callbackURL: window.location.origin,
    });
  } catch (error) {
    console.error("Discord sign-in error:", error);
  }
};
```

</CodeTabs>

You can't set Google's `prompt` parameter, so you can't force Google's account chooser with `prompt=select_account`. Managed Better Auth doesn't send `prompt` to Google, and it ignores a `prompt` value in the `signIn.social()` request. Google sign-in uses Google's default behavior. This applies with shared keys and with your own Google credentials.

## Handle the callback

After the OAuth exchange completes, Managed Better Auth redirects the browser to your **`callbackURL`**. Then load or refresh session state in your client:

```jsx {4-9} filename="src/App.jsx"
import { authClient } from './auth';

useEffect(() => {
  authClient.getSession().then(({ data }) => {
    if (data?.session) {
      setUser(data.session.user);
    }
    setLoading(false);
  });
}, []);
```

## Custom redirect URLs

Specify different URLs for new users or errors:

```jsx {3-5} filename="src/App.jsx"
await authClient.signIn.social({
  provider: "google", // or "github", "vercel", "microsoft", "apple", "discord"
  callbackURL: "/dashboard",
  newUserCallbackURL: "/welcome",
  errorCallbackURL: "/error",
});
```

A relative URL resolves against the request's `Origin`, so that `Origin` must be a [trusted domain](/docs/auth/guides/configure-domains). If it isn't trusted, or it's `null` (as from a sandboxed iframe or a `file://` page), `signIn.social()` fails with `403` `INVALID_ORIGIN`. For a `null` `Origin`, pass `callbackURL` and any other redirect URLs as absolute URLs on a trusted domain.

## Link a social account

A signed-in user can add a social provider to their account with `linkSocial()`. Afterward, they can sign in with either method.

```jsx filename="src/Settings.jsx"
import { authClient } from './auth';

await authClient.linkSocial({
  provider: "github", // or "google", "vercel", "microsoft", "apple", "discord"
  callbackURL: "/settings",
});
```

Managed Better Auth checks the request before it starts the link:

- The request must come from a [trusted domain](/docs/auth/guides/configure-domains). A relative `callbackURL` resolves against that `Origin`.
- The user must be signed in.
- For a redirect link, the user's email must be verified. This applies even when your project doesn't require email verification for sign-in. An unverified user gets `403` `EMAIL_NOT_VERIFIED`. An ID-token link (`linkSocial()` with `idToken`) doesn't get this check. See [Email verification](/docs/auth/guides/email-verification).
- With [shared keys](#about-shared-keys), you can't pass `scopes` or `additionalParams`, because one Neon OAuth app serves every project. The request fails with `400` `SHARED_PROVIDER_PARAMS_NOT_ALLOWED`. To request extra scopes, [use your own OAuth app](#replace-shared-google-keys).

`linkSocial()` returns a start URL and the SDK sends the browser there. The start URL works once. Opening it again returns `409` `LINK_INIT_ALREADY_USED`, so call `linkSocial()` again to retry.

### Complete the link in your app

The provider account isn't linked when the provider redirects back. Managed Better Auth sends the browser to your `callbackURL` with a `neon_auth_session_verifier` query parameter, and the link is saved only when your app redeems that verifier. It must be redeemed from the same browser and the same session that started the link.

Use `@neon/auth` 0.9.0 or later. The SDK redeems the verifier for you:

- In the browser, `authClient.getSession()` on the `callbackURL` page sends the verifier from the page URL, as in [Handle the callback](#handle-the-callback). This works in any app, and in Next.js the call goes through the [auth handler](/docs/auth/reference/nextjs-server#auth-handler).
- In Next.js, the [middleware](/docs/auth/reference/nextjs-server#auth-middleware) also redeems it when the browser loads the page.

If you mount the auth handler somewhere other than `/api/auth` and use the middleware, set the middleware's `basePath` to that path. See the middleware [parameters](/docs/auth/reference/nextjs-server#parameters-2).

### Handle link errors

A failed link doesn't sign the user out. Your app hears about it with an `error` query parameter on the page the browser returns to:

- **The provider step fails.** Managed Better Auth redirects to `errorCallbackURL`, or to `callbackURL` if you didn't set one, with `?error=<code>`. Nothing is linked. For example, `email_does_not_match` means the provider account uses a different email, and `account_already_linked_to_different_user` means another user already linked it.
- **Your app can't redeem the verifier.** On a page load, the middleware removes the verifier and redirects to the same URL with `?error=<code>`, such as `?error=LINK_SESSION_MISMATCH`. If the URL already has an `error` parameter, the middleware leaves it as it is. Without the middleware, `getSession()` returns the error, and the browser client removes the verifier from the URL.

In rare cases, the link is refused while the verifier is redeemed, because something changed after the provider step. For example, another user linked the same provider account in the meantime. `getSession()` still succeeds, and no error parameter is added. To confirm a link, check for the provider in `authClient.listAccounts()`.

### Link error codes

| Status | Code                                  | Cause                                                                               |
| ------ | ------------------------------------- | ----------------------------------------------------------------------------------- |
| `403`  | `INVALID_ORIGIN`                      | The request's `Origin` isn't a trusted domain                                       |
| `401`  | `UNAUTHORIZED`                        | No signed-in session                                                                |
| `403`  | `EMAIL_NOT_VERIFIED`                  | Redirect links only: the user's email isn't verified                                |
| `404`  | `PROVIDER_NOT_FOUND`                  | The provider isn't enabled on this branch                                           |
| `400`  | `SHARED_PROVIDER_PARAMS_NOT_ALLOWED`  | `scopes` or `additionalParams` sent with shared keys                                |
| `409`  | `LINK_INIT_ALREADY_USED`              | The start URL was already opened                                                    |
| `401`  | `LINK_SESSION_NOT_FOUND`              | The verifier was redeemed without a signed-in session                               |
| `403`  | `LINK_SESSION_MISMATCH`               | The verifier was redeemed by a different session than the one that started the link |
| `400`  | `LINK_CALLBACK_NOT_FOUND`             | The provider step didn't finish before the verifier was redeemed                    |
| `400`  | `VERIFICATION_NOT_FOUND`              | The verifier is unknown, expired, or already used                                   |
| `400`  | `SESSION_CHALLENGE_COOKIE_NOT_FOUND`  | The verifier was redeemed from a different browser                                  |
| `400`  | `SESSION_CHALLENGE_COOKIE_TAMPERED`   | The browser's session challenge cookie was altered                                  |
| `400`  | `SESSION_CHALLENGE_VALIDATION_FAILED` | The session challenge cookie doesn't match the verifier                             |

## Production setup

For production, configure your own OAuth app credentials. GitHub, Vercel, Microsoft, Apple, and Discord OAuth require custom credentials. Replace Google's shared keys with your own too, because the Neon Google client isn't for production apps.

### 1. Register redirect URIs with each provider

Managed Better Auth uses [Better Auth](https://www.better-auth.com/) callback routes. For each OAuth provider you enable, register a redirect URI with this shape:

```text
{NEON_AUTH_BASE_URL}/callback/{provider}
```

Use the **Auth base URL** from the Neon Console for that branch. In your app it is usually the `NEON_AUTH_BASE_URL` or `VITE_NEON_AUTH_URL` value, or the URL you pass to `createAuthClient`. Do not add a trailing slash before `/callback`.

Replace `{provider}` with `google`, `github`, `vercel`, `microsoft`, `apple`, or `discord`.

Example authorized redirect URI for Google:

```text
https://ep-example.neonauth.us-east-2.aws.neon.tech/neondb/auth/callback/google
```

Whether you use the [Next.js auth proxy](/docs/auth/reference/nextjs-server#auth-handler) (`app/api/auth/[...path]/route.ts`) or call Managed Better Auth from the browser, the provider redirects to **`{NEON_AUTH_BASE_URL}/callback/{provider}`** for that branch.

<Admonition type="important" title="Do not confuse two different URLs">
The **`callbackURL`** argument in `signIn.social()` is where users land **after** Managed Better Auth finishes the flow. That URL must live on an origin you add under [trusted domains](/docs/auth/guides/configure-domains).

The provider's **authorized redirect URI** is where Google (or GitHub, and so on) sends the browser **during** the OAuth handshake. It must be **`{NEON_AUTH_BASE_URL}/callback/{provider}`**, not your app's homepage or only the `callbackURL`.

Using only your marketing site's URL in Google Cloud Console, or only the `callbackURL`, is a common cause of `redirect_uri_mismatch`.
</Admonition>

**Google Cloud Console**

Create an OAuth client with application type **Web application**. Under **Authorized redirect URIs**, add **`{NEON_AUTH_BASE_URL}/callback/google`** for each branch or environment (production, local testing against a branch, previews). Under **Authorized JavaScript origins**, include origins where your UI runs (for example `http://localhost:5173`, `https://myapp.com`) when Google asks for them, and include your Managed Better Auth origin (the scheme and host of `NEON_AUTH_BASE_URL`) if required.

**GitHub**

Set **Authorization callback URL** to **`{NEON_AUTH_BASE_URL}/callback/github`**.

**Vercel**

Set the authorization callback URL to **`{NEON_AUTH_BASE_URL}/callback/vercel`**. In the Vercel app's permissions, enable the **`openid`**, **`email`**, and **`profile`** scopes, which Managed Better Auth requires to create a session. See [Vercel's OAuth app docs](https://vercel.com/docs/sign-in-with-vercel/manage-from-dashboard#create-an-app).

**Microsoft**

See [Microsoft setup](#microsoft-setup) for the redirect URI, tenant, and email verification settings.

**Apple**

See [Apple setup](#apple-setup). Apple requires an HTTPS redirect URI, so it can't be used with `localhost`.

**Discord**

See [Discord setup](#discord-setup) for the redirect URI and how Discord email verification affects account linking.

### 2. Add trusted domains for your app

Before testing production OAuth, add every origin you pass as **`callbackURL`** (and related URLs) to Managed Better Auth's allowlist. See [Configure trusted domains](/docs/auth/guides/configure-domains).

### 3. Create OAuth apps and paste credentials into Neon

Create OAuth apps with your providers:

- [Google OAuth setup](https://developers.google.com/identity/protocols/oauth2/web-server) (see [Google OAuth branding](#google-oauth-branding) below before going live)
- [GitHub OAuth setup](https://docs.github.com/en/apps/oauth-apps/building-oauth-apps/creating-an-oauth-app)
- [Vercel OAuth setup](https://vercel.com/docs/sign-in-with-vercel/manage-from-dashboard#create-an-app)
- [Microsoft setup](#microsoft-setup)
- [Apple setup](#apple-setup)
- [Discord setup](#discord-setup)

Then give the **Client ID** and **Client Secret** to Managed Better Auth for that branch. Apple and Microsoft take a few extra fields, described in their sections below.

<Tabs labels={["Console", "CLI", "API"]}>

<TabItem>

In the Neon Console, open your **project** and select the **branch**, then go to **Settings → Auth**. Under **OAuth providers**, click **Add OAuth provider** (or open an existing provider's **⋮** menu and choose **Configure**).

The dialog shows the exact **authorization callback URL** to register with the provider (for example, `{NEON_AUTH_BASE_URL}/callback/github`). Copy it from the dialog rather than assembling it by hand, then enter your **Client ID** and **Client Secret**.

Click **Add** (or **Update** when editing an existing provider) to save. Neon applies the change to the branch and confirms with a success message. Your app uses the new credentials on the next sign-in. A provider using Neon's shared keys shows a **Shared keys** badge until you add your own.

To disable a provider, open its **⋮** menu and choose **Remove**. Its sign-in button no longer appears in your app.

</TabItem>

<TabItem>

Add a provider with [`neon neon-auth oauth-provider add`](/docs/cli/neon-auth#oauth-provider-add):

```bash shouldWrap
neon neon-auth oauth-provider add --provider-id google --oauth-client-id <client-id> --oauth-client-secret <client-secret>
```

For Apple, pass the `.p8` key file, your Team ID, and the Key ID. For Microsoft, `--microsoft-tenant-id` is optional:

```bash shouldWrap
neon neon-auth oauth-provider add --provider-id apple --oauth-client-id <services-id> --oauth-client-secret-file AuthKey_XXXXXXXXXX.p8 --apple-team-id <team-id> --apple-key-id <key-id>

neon neon-auth oauth-provider add --provider-id microsoft --oauth-client-id <client-id> --oauth-client-secret <client-secret> --microsoft-tenant-id <tenant>
```

For Discord, use the same command as Google with `--provider-id discord`.

</TabItem>

<TabItem>

Send a `POST` request to the [add OAuth provider](/docs/reference/api/auth/add-branch-neon-auth-oauth-provider) endpoint. Replace `{project_id}` and `{branch_id}` with your project and branch IDs.

```bash shouldWrap
curl -X POST 'https://console.neon.tech/api/v2/projects/{project_id}/branches/{branch_id}/auth/oauth_providers' \
  -H "Authorization: Bearer $NEON_API_KEY" \
  -H 'Content-Type: application/json' \
  -d '{"id": "google", "client_id": "<client-id>", "client_secret": "<client-secret>"}'
```

For Discord, use the same request with `"id": "discord"`.

Apple and Microsoft accept additional fields. For Apple, `client_secret` is the full contents of the `.p8` file, including the `BEGIN` and `END` lines, with newlines encoded as `\n` in JSON:

```json
{
  "id": "apple",
  "client_id": "<services-id>",
  "client_secret": "<contents-of-p8-file>",
  "apple_team_id": "<team-id>",
  "apple_key_id": "<key-id>"
}
```

```json
{
  "id": "microsoft",
  "client_id": "<client-id>",
  "client_secret": "<client-secret>",
  "microsoft_tenant_id": "<tenant>"
}
```

</TabItem>

</Tabs>

Managed Better Auth will use your configured credentials for that branch.

### Replace shared Google keys

Google is enabled with shared keys by default, so switching to your own Google OAuth app replaces an existing provider rather than adding a new one.

- **CLI or API:** Update the provider in place with [`neon neon-auth oauth-provider update`](/docs/cli/neon-auth#oauth-provider-update) or the [update OAuth provider](/docs/reference/api/auth/update-branch-neon-auth-oauth-provider) endpoint. You don't need to remove the provider first.

  ```bash shouldWrap
  neon neon-auth oauth-provider update --provider-id google --oauth-client-id <client-id> --oauth-client-secret <client-secret>
  ```

- **Neon Console:** The Console can't switch a provider from shared keys to your own credentials. Open the Google provider's **⋮** menu, choose **Remove Google**, and confirm. Then click **Add OAuth provider**, choose Google, and enter your Client ID and secret. Google sign-in is unavailable between removing and adding the provider, so do it before launch or use the CLI. The Console can't add Google back with shared keys. To return to them, run `neon neon-auth oauth-provider add --provider-id google` without a Client ID and secret.

Run `neon neon-auth oauth-provider list` to confirm the change. The provider type changes from `shared` to `standard` and shows your Client ID.

### Branches and preview deployments

Each branch has its own **`NEON_AUTH_BASE_URL`**. Register **`{NEON_AUTH_BASE_URL}/callback/google`** (and other providers you use) for every branch you test against (for example preview databases).

For preview deployments, trusted domains support **wildcard patterns** on the leftmost label (for example `https://*.preview.example.com`), so you can cover many preview hosts without listing each one. Vercel's generated `*.vercel.app` preview URLs can't be matched safely by a wildcard. See [Wildcard domains for previews](/docs/auth/guides/configure-domains#wildcard-domains-for-previews). See [Configure trusted domains](/docs/auth/guides/configure-domains), [Branching authentication](/docs/auth/branching-authentication), and the API for [trusted domains](/docs/reference/api/auth/add-branch-neon-auth-trusted-domain).

## Microsoft setup

Register an app in the [Microsoft Entra admin center](https://entra.microsoft.com) and give its credentials to Managed Better Auth.

1. Go to **Entra ID** > **App registrations** and select **New registration**.
2. Choose the **Supported account types** that match who should be able to sign in. This setting should agree with the tenant value you set in Neon (see below).
3. Under **Redirect URI**, select the **Web** platform and enter **`{NEON_AUTH_BASE_URL}/callback/microsoft`**.
4. After you register the app, copy the **Application (client) ID**.
5. Go to **Certificates & secrets**, create a **New client secret**, and copy its **Value**. Microsoft shows the value only once.
6. Add the Client ID and Client Secret to the branch, as described in [Create OAuth apps and paste credentials into Neon](#3-create-oauth-apps-and-paste-credentials-into-neon).

Microsoft client secrets expire. Create a new secret and update the provider in Neon before the old one expires.

Managed Better Auth requests the `openid`, `profile`, `email`, `User.Read`, and `offline_access` scopes when a user signs in with Microsoft, and you can't change this list in the provider settings.

### Tenant

By default, Managed Better Auth signs users in against the `common` Microsoft endpoint. To restrict sign-in, set the optional **`microsoft_tenant_id`** (`--microsoft-tenant-id` in the CLI) to one of:

| Value           | Who can sign in                                                  |
| --------------- | ---------------------------------------------------------------- |
| `common`        | Work or school accounts from any tenant, and personal accounts   |
| `organizations` | Work or school accounts from any tenant                          |
| `consumers`     | Personal Microsoft accounts only                                 |
| A tenant ID     | Accounts in that tenant (a GUID)                                 |
| A tenant domain | Accounts in that tenant (for example, `contoso.onmicrosoft.com`) |

The tenant value must be compatible with the **Supported account types** you chose for the app registration. The tenant ID is returned in API responses.

### Email verification

Managed Better Auth treats a Microsoft email as verified only when Microsoft says the user's home tenant owns the email domain. Microsoft sends this in two optional ID token claims, `xms_edov` and `acct`. They aren't in the token by default, so you add them to your app registration.

Without these claims, Microsoft sign-in still works, but the email is treated as unverified:

- If a user with the same email already exists (for example, from Google, GitHub, or email and password), Microsoft sign-in fails with `account_not_linked` and no account is created.
- A new user who signs in with Microsoft is created with an unverified email.
- A signed-in user can't link a Microsoft account, and the attempt fails with `unable_to_link_account`.

To add the claims:

1. In the Entra admin center, go to **Entra ID** > **App registrations** and select your app.
2. Under **Manage**, select **Token configuration**.
3. Select **Add optional claim**, choose the **ID** token type, select `acct` and `xms_edov`, then select **Add**.
4. If you're asked to turn on the Microsoft Graph `email` permission, accept. `xms_edov` is sent only when the token also has the `email` claim.

You can also edit the app manifest (**Manage** > **Manifest**). Keep any optional claims you already have:

```json
"optionalClaims": {
  "idToken": [
    { "name": "acct", "essential": false },
    { "name": "xms_edov", "essential": false },
    { "name": "email", "essential": false }
  ]
}
```

Managed Better Auth marks the email verified only when `xms_edov` is `true` and `acct` is `0`:

- `xms_edov` is `true` when the email belongs to a domain that the user's tenant has verified.
- `acct` is `0` for a member of the tenant and `1` for a guest.

Users who sign in as guests or with a personal Microsoft account don't meet both conditions, so their emails stay unverified. See Microsoft's [optional claims reference](https://learn.microsoft.com/en-us/entra/identity-platform/optional-claims-reference) and [Configure optional claims](https://learn.microsoft.com/en-us/entra/identity-platform/optional-claims).

## Apple setup

Sign in with Apple needs four values from your [Apple Developer account](https://developer.apple.com/account):

| Apple value                    | Managed Better Auth field                                         |
| ------------------------------ | ----------------------------------------------------------------- |
| Services ID                    | Client ID (`client_id`)                                           |
| Sign in with Apple key (`.p8`) | Client secret (`client_secret`), the full multi-line PEM contents |
| Team ID                        | `apple_team_id`                                                   |
| Key ID (10 characters)         | `apple_key_id`                                                    |

To get them:

1. Under **Certificates, Identifiers & Profiles** > **Identifiers**, create an **App ID** with the **Sign in with Apple** capability enabled if you don't have one.
2. Create a **Services ID**. Enable **Sign in with Apple** for it and select **Configure**.
3. Set the primary App ID. Add your Auth base URL's host as a **Domain**, and add **`{NEON_AUTH_BASE_URL}/callback/apple`** as a **Return URL**. For example:

   ```text
   https://ep-example.neonauth.us-east-2.aws.neon.tech/neondb/auth/callback/apple
   ```

4. Under **Keys**, create a key with **Sign in with Apple** enabled, associated with your App ID. Download the `.p8` file (Apple lets you download it once) and note the **Key ID**.
5. Copy your **Team ID** from the Membership details page.

Apple requires an HTTPS return URL, so `localhost` URLs aren't accepted.

Managed Better Auth signs the client secret JWT that Apple expects, using your private key, so you don't generate or rotate a client secret yourself. API responses show a masked fingerprint of the key and never return the key itself.

To rotate the key, create a new key in Apple Developer and update the provider with the new `.p8` contents. The request must include the new key's `apple_key_id` (`--apple-key-id`) in the same request.

## Discord setup

Create an application in the [Discord Developer Portal](https://discord.com/developers/applications) and give its credentials to Managed Better Auth. Neon has no shared Discord credentials, so you always use your own application.

1. Select **New Application**, give it a name, and create it.
2. Go to **OAuth2**. Copy the **Client ID**, then select **Reset Secret** and copy the **Client Secret**. Discord shows the secret only once.
3. Under **Redirects**, add **`{NEON_AUTH_BASE_URL}/callback/discord`** and save your changes. For example:

   ```text
   https://ep-example.neonauth.us-east-2.aws.neon.tech/neondb/auth/callback/discord
   ```

4. Add the Client ID and Client Secret to the branch, as described in [Create OAuth apps and paste credentials into Neon](#3-create-oauth-apps-and-paste-credentials-into-neon).

Managed Better Auth requests the `identify` and `email` scopes, so you don't need to configure scopes in Discord.

### Email verification

Managed Better Auth treats a Discord email as verified only when Discord reports it as verified. If the user hasn't verified their email with Discord:

- If a user with the same email already exists (for example, from Google, GitHub, or email and password), Discord sign-in can't link to that user.
- A new user who signs in with Discord is created with an unverified email.

A Discord account with no email can't sign in. The callback fails with `email_not_found`.

## Google OAuth branding

When using your own Google OAuth credentials, users will see a consent screen before signing in. Google shows a **Continue to** label that uses the hostname from your OAuth redirect URI (see [Production setup](#production-setup)), typically the Neon-managed host from your **`NEON_AUTH_BASE_URL`**.

Without completing the OAuth consent screen branding (app name, support email, and authorized domains in Google Cloud Console), the consent UI can look generic or confusing even when your Client ID and Client Secret are correct.

To show your app's name on the consent screen:

1. Go to [Google Cloud Console → OAuth consent screen](https://console.cloud.google.com/auth/branding)
2. Fill in the required app information:
   - **App name**: the name users will see on the consent screen
   - **User support email**: a contact email for users with auth questions
   - **Developer contact information**: your email address (not shown to users)
3. Under **Authorized domains**, add your app's domain (for example, `myapp.com`)
4. Save your changes

<Admonition type="important" title="Verification required for public apps">
Apps in **Testing** status only allow Google accounts you list as **test users**. Everyone else sees errors or a blocked consent flow regardless of branding. To show your production branding and allow all users, publish the OAuth consent screen and complete Google verification when required. Verification typically takes a few business days but can take longer depending on the scopes you request.
</Admonition>

<DetailIconCards>

<a href="/docs/auth/guides/email-verification" description="Add email verification" icon="check">Email Verification</a>

</DetailIconCards>

<NeedHelp/>
