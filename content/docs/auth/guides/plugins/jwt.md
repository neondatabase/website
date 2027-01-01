---
title: JWT
subtitle: Authenticate using JSON Web Tokens (JWT) for external services
summary: >-
  Managed Better Auth's JWT plugin lets backend services, CLI tools, and cross-domain API
  requests retrieve raw JSON Web Tokens via `authClient.getSession()`
  (`data.session.token`) or the `set-auth-jwt` response header, rather than relying on HTTP-only session
  cookies. Tokens are signed with EdDSA (Ed25519) and expire in 15 minutes;
  verify them using the JWKS endpoint at
  `<YOUR_NEON_AUTH_URL>/.well-known/jwks.json`. This plugin is not a substitute
  for session management in browser-based apps, and custom JWT claims are not
  supported.
enableTableOfContents: true
redirectFrom:
  - /docs/auth/guides/jwt
  - /docs/auth/jwt
updatedOn: '2026-11-30T20:47:45.934Z'
---

Managed Better Auth is built on [Better Auth](https://www.better-auth.com/) and provides support for JWT plugin APIs through the Neon SDK. You do not need to manually install or configure the Better Auth JWT plugin.

While Managed Better Auth primarily relies on **secure, HTTP‑only cookies** (sessions) for browser‑based authentication, certain scenarios require a raw token. In these cases, the JWT plugin is especially useful:

- **Microservices:** Sharing identity between backend services.
- **Separate frontend and backend domains:** Authenticating API requests from a domain different than your main application.
- **CLI tools:** Enabling authentication from the command‑line interface.

<Admonition type="warning" title="Sessions vs. JWTs">
This plugin is **not** a replacement for session management in web applications. For standard browser-based apps (Next.js, React, Vue, etc.), rely on the default session cookie mechanism provided by `authClient.signIn` and `authClient.getSession`.

Only use JWTs when you specifically need to authorize requests to services that cannot access the browser's cookie jar.
</Admonition>

## Prerequisites

- A Neon project with **Auth enabled**.

## Retrieve a token

You can retrieve a JWT for the currently signed-in user using the Neon SDK.

### Using the SDK method

To get a raw token string, call `authClient.getSession()`. The SDK puts the session's JWT in `data.session.token`. This is the recommended approach for client applications that need to attach a token to an API request header manually.

```ts shouldWrap filename="src/get-token.ts"
import { authClient } from './auth';

export async function getJwtToken() {
  const { data, error } = await authClient.getSession();

  if (error) throw error;

  // The JWT string (for example, "eyJhbGciOiJFZ..."), or undefined when no one is signed in
  return data?.session.token;
}
```

If your app is served from a different origin than your Managed Better Auth URL (for example a Vite or SPA dev server on `localhost` talking to auth on `*.neon.tech`), make sure the auth client sends the session cookie on cross-origin requests, so that `getSession()` can find the session:

```ts filename="src/auth.ts"
import { createAuthClient } from '@neon/auth';
import { BetterAuthReactAdapter } from '@neon/auth/react/adapters';

export const authClient = createAuthClient(import.meta.env.VITE_NEON_AUTH_URL, {
  adapter: BetterAuthReactAdapter({ fetchOptions: { credentials: 'include' } }),
});
```

Cross-domain setups have further limitations, notably Safari ITP blocking third-party cookies, with reverse-proxy or shared-parent-domain workarounds. See [Better Auth: Safari, ITP, and Cross-Domain Setups](https://www.better-auth.com/docs/concepts/cookies#safari-itp-and-cross-domain-setups).

### Using the session header

When you call `authClient.getSession()`, Managed Better Auth automatically includes a JWT in the response headers. If you are using a custom fetcher or need to intercept the token immediately after a session check:

```ts
await authClient.getSession({
  fetchOptions: {
    onSuccess: (ctx) => {
      const jwt = ctx.response.headers.get('set-auth-jwt');
      console.log('JWT:', jwt);
    },
  },
});
```

### Example decoded JWT payload

A typical decoded JWT payload looks like this:

```json
{
  "iat": 1766320685,
  "name": "User Name",
  "email": "user@email.com",
  "emailVerified": false,
  "createdAt": "2025-12-20T11:04:41.437Z",
  "updatedAt": "2025-12-20T11:04:41.437Z",
  "role": "authenticated",
  "banned": false,
  "banReason": null,
  "banExpires": null,
  "id": "860dc360-609f-4b7d-9e70-ec93fe6414d3",
  "sub": "860dc360-609f-4b7d-9e70-ec93fe6414d3",
  "exp": 1766321585,
  "iss": "<YOUR_NEON_AUTH_URL_ORIGIN>",
  "aud": "<YOUR_NEON_AUTH_URL_ORIGIN>"
}
```

The token leaves out the user's `image` to keep it small. To show a profile image, read it from the session's user object or the `neon_auth.user` table instead.

### Organization claim

If the user belongs to an [organization](/docs/auth/guides/plugins/organization), the JWT includes an `o` claim describing the session's active organization:

```json
{
  "o": {
    "id": "2644b1c7-6d77-46bf-bcf1-832f7616db16",
    "slug": "example-org",
    "role": "owner"
  }
}
```

- `id`: the organization ID
- `slug`: the organization slug
- `role`: the user's role in the organization, such as `owner`, `admin`, or `member`

The `o` claim is left out of the token when the session has no active organization or the Organization plugin is disabled for the branch. Creating an organization makes it the active organization for that session. To switch, call `authClient.organization.setActive()`.

The `role` value is read when the token is issued. If a user's role changes, tokens issued afterward include the new role, but an existing token keeps the old role until it expires. Tokens expire after 15 minutes.

## Verify a token

To verify the authenticity of a JWT, you need to validate its signature using the public keys provided by JWKS (JSON Web Key Set).

Managed Better Auth exposes a public JWKS endpoint that contains the public keys necessary to verify the signature of your JWTs.

### The JWKS endpoint

Your Managed Better Auth JWKS endpoint is located at:

```
<YOUR_NEON_AUTH_URL>/.well-known/jwks.json
```

If you verify Managed Better Auth JWTs inside [Neon Functions](/docs/compute/functions/overview), the platform injects `NEON_AUTH_BASE_URL` and `NEON_AUTH_JWKS_URL` when Managed Better Auth is provisioned on the branch. Use `NEON_AUTH_JWKS_URL` directly instead of deriving it yourself. See [Functions environment variables](/docs/compute/functions/environment-variables#neon-injected-variables).

### Verification example

The following examples demonstrate how to verify a Managed Better Auth JWT in several programming languages. No matter which language you use, the process is the same: fetch the JWKS from the provided endpoint and use it to validate the token’s signature and claims. If your preferred language isn’t included here, you can apply these same principles in your own environment.

<Admonition type="info" title="Production Readiness">
The following examples are provided for reference only and are not guaranteed to be production‑ready. Be sure to implement proper caching, error handling, and security best practices as required for your application.
</Admonition>

<Tabs labels={["Node.js", "Python", "Go"]}>

<TabItem>

1. Install the library:

   ```bash
   npm install jose
   ```

2. Use the following example code as a reference to verify a JWT:

   ```ts shouldWrap
   import { jwtVerify, createRemoteJWKSet } from 'jose';

   const NEON_AUTH_BASE_URL = process.env.NEON_AUTH_BASE_URL!;
   const NEON_JWKS_URL = `${NEON_AUTH_BASE_URL}/.well-known/jwks.json`;
   const JWKS = createRemoteJWKSet(new URL(NEON_JWKS_URL));
   // Managed Better Auth sets both `iss` and `aud` to the origin of your auth URL
   const ORIGIN = new URL(NEON_AUTH_BASE_URL).origin;

   export async function validateNeonToken(token: string) {
       try {
           const { payload } = await jwtVerify(token, JWKS, {
               algorithms: ['EdDSA'],
               issuer: ORIGIN,
               audience: ORIGIN,
           });

           return payload;
       } catch (error) {
           console.error('Token validation failed:', error);
           return null;
       }
   }

   validateNeonToken('<YOUR_JWT_TOKEN>').then((payload) => {
       if (payload) {
           console.log('Token is valid. Payload:', payload);
       } else {
           console.log('Token is invalid.');
       }
   });
   ```

   > Replace `<YOUR_JWT_TOKEN>` with the actual JWT token you want to verify.

</TabItem>

<TabItem>

1. Install the library:

   ```bash
   pip install PyJWT requests cryptography
   ```

2. Use the following example code as a reference to verify a JWT:

   ```py
   import base64
   import os
   from urllib.parse import urlparse

   import jwt
   import requests
   from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PublicKey
   from jwt import PyJWTError

   NEON_AUTH_BASE_URL = os.environ.get("NEON_AUTH_BASE_URL", "")
   NEON_JWKS_URL = f"{NEON_AUTH_BASE_URL}/.well-known/jwks.json"
   parsed = urlparse(NEON_AUTH_BASE_URL)
   ORIGIN = f"{parsed.scheme}://{parsed.netloc}"

   def get_jwks():
       response = requests.get(NEON_JWKS_URL)
       response.raise_for_status()
       return response.json()

   def get_signing_key(token, jwks):
       unverified_header = jwt.get_unverified_header(token)
       kid = unverified_header["kid"]

       for jwk in jwks["keys"]:
           if jwk["kid"] == kid:
               x = jwk["x"]
               public_key_bytes = base64.urlsafe_b64decode(x + "==")
               return Ed25519PublicKey.from_public_bytes(public_key_bytes)

       raise ValueError("Matching JWK not found")

   def validate_neon_token(token: str):
       try:
           jwks = get_jwks()
           signing_key = get_signing_key(token, jwks)

           payload = jwt.decode(
               token, key=signing_key, algorithms=["EdDSA"], issuer=ORIGIN, audience=ORIGIN
           )

           return payload

       except PyJWTError as error:
           print("Token validation failed:", error)
           return None
       except Exception as error:
           print("Unexpected error:", error)
           return None


   payload = validate_neon_token("<YOUR_JWT_TOKEN>")

   if payload:
       print("Token is valid. Payload:", payload)
   else:
       print("Token is invalid.")
   ```

   > Replace `<YOUR_JWT_TOKEN>` with the actual JWT token you want to verify.

</TabItem>

<TabItem>

1. Install the library:

   ```bash
   go get github.com/golang-jwt/jwt/v5
   go get github.com/MicahParks/keyfunc/v3
   ```

2. Use the following example code as a reference to verify a JWT:

   ```go
   package main

   import (
       "fmt"
       "log"
       "net/url"
       "os"

       "github.com/MicahParks/keyfunc/v3"
       "github.com/golang-jwt/jwt/v5"
   )

   func ValidateNeonToken(tokenString string) (jwt.MapClaims, error) {
       baseURL := os.Getenv("NEON_AUTH_BASE_URL")
       if baseURL == "" {
           return nil, fmt.Errorf("NEON_AUTH_BASE_URL is not set")
       }

       jwksURL := fmt.Sprintf("%s/.well-known/jwks.json", baseURL)

       u, err := url.Parse(baseURL)
       if err != nil {
           return nil, fmt.Errorf("failed to parse base URL: %w", err)
       }
       expectedIssuer := fmt.Sprintf("%s://%s", u.Scheme, u.Host)

       jwks, err := keyfunc.NewDefault([]string{jwksURL})
       if err != nil {
           return nil, fmt.Errorf("failed to create JWKS from resource at %s: %w", jwksURL, err)
       }

       token, err := jwt.Parse(tokenString, func(token *jwt.Token) (interface{}, error) {
           return jwks.Keyfunc(token)
       },
           jwt.WithIssuer(expectedIssuer),
           jwt.WithValidMethods([]string{"EdDSA"}),
       )

       if err != nil {
           return nil, err
       }

       if claims, ok := token.Claims.(jwt.MapClaims); ok && token.Valid {
           return claims, nil
       }

       return nil, fmt.Errorf("invalid token claims")
   }

   func main() {
       tokenString := "<YOUR_JWT_TOKEN>"

       claims, err := ValidateNeonToken(tokenString)
       if err != nil {
           log.Printf("Token validation failed: %v\n", err)
           return
       }

       fmt.Printf("Token is valid. Payload: %+v\n", claims)
   }
   ```

   > Replace `<YOUR_JWT_TOKEN>` with the actual JWT token you want to verify.

</TabItem>

</Tabs>

## Limitations

Because Managed Better Auth is a managed service, certain server-side configurations available in the standalone Better Auth library are pre-configured by Neon and cannot be changed:

- **Signing algorithm:** Managed Better Auth uses **EdDSA (Ed25519)** by default for high security and performance. Ensure your verification libraries support this algorithm.
- **Expiration:** Tokens expire in **15 minutes** (access tokens). Call `authClient.getSession()` whenever you need a token. The SDK fetches a new one when the cached token is about to expire.
- **Custom claims:** Currently, the JWT payload contains the default user information. Custom claims are not supported at this time.

## Troubleshooting

### Token rejection

If a token is rejected during verification, check the following:

1. Verify that you are using the correct JWKS endpoint for your Managed Better Auth instance. The issuer (`iss`) and audience (`aud`) of the token must both match the origin of your Managed Better Auth URL, not the full URL. For example, if your Managed Better Auth URL is `https://ep-xx.aws.neon.tech/neondb/auth`, both should be `https://ep-xx.aws.neon.tech`.
2. Confirm that your verification library supports **EdDSA** (Ed25519).
3. Make sure the token has not expired.
4. Check that the `kid` in the JWT header matches one of the keys in the JWKS response. If not, fetch the latest keys from the JWKS endpoint.

<NeedHelp />
