---
title: Call Neon AI Gateway with OIDC and session tokens instead of stored keys
subtitle: Verify Managed Better Auth session JWTs and Vercel OIDC tokens in a Neon Function proxy, with the workloads you trust listed in Postgres, so browsers and deployments call Neon AI Gateway without a stored credential.
author: rishi-raj-jain
enableTableOfContents: true
excludeFromBlog: true
createdAt: '2026-12-23T10:00:00.000Z'
updatedOn: '2026-12-29T11:26:29.276Z'
---

To call [Neon AI Gateway](/docs/ai-gateway/overview) from browsers and Vercel deployments without storing a credential, add two token resolvers to the [AI Gateway proxy](/guides/ai-gateway-proxy-neon-functions) on Neon Functions. The resolvers accept the session JWTs that [Managed Better Auth](/docs/auth/overview) issues to signed-in users, and the [OIDC tokens](https://vercel.com/docs/oidc) that Vercel issues to each deployment. The proxy checks each token's signature. A Postgres table lists the workloads it trusts.

In this guide, you'll add both resolvers, limit Vercel tokens by team, project, and environment, and call the proxy from a browser, a Vercel Function, and Claude Code.

## Demo

Here's one proxy accepting a session JWT, a Vercel OIDC token, an exchanged key, and a proxy key.

<Tabs labels={["Browser", "Vercel", "Claude Code", "Resolvers"]}>

<TabItem>

**Browser** is a page that signs in with Managed Better Auth. It streams a Claude reply through the proxy and uses the session JWT as its key.

![A browser page signed in as alice@example.com, streaming a two-sentence explanation of Postgres MVCC through the proxy](https://cdn.neonapi.io/public/guides/ai-gateway-proxy-oidc-session-auth/ai-gateway-proxy-oidc-session-auth-browser.png)

</TabItem>

<TabItem>

**Vercel** shows a Vercel Function that streams a reply with its OIDC token. It also shows the caller the proxy resolves for the production deployment.

![A terminal calling a Vercel Function that streams a reply through the proxy, then its whoami route, which shows source oidc, the trusted name, team web, and environment production](https://cdn.neonapi.io/public/guides/ai-gateway-proxy-oidc-session-auth/ai-gateway-proxy-oidc-session-auth-vercel.png)

</TabItem>

<TabItem>

**Claude Code** writes and runs `primes.mjs`. Its `apiKeyHelper` reads a session JWT, so the proxy sees each request as the signed-in user.

![Claude Code 2.1.358 on Sonnet 5.5 writing primes.mjs and running it with node, which prints the first 10 primes](https://cdn.neonapi.io/public/guides/ai-gateway-proxy-oidc-session-auth/ai-gateway-proxy-oidc-session-auth-claude-code.png)

</TabItem>

<TabItem>

**Resolvers** shows the caller the proxy resolves for five credentials: a session JWT, a Vercel OIDC token, an exchanged key, a proxy key, and an unknown key.

![A terminal calling the whoami route with five credentials: a session JWT resolves to source jwt, a Vercel token to oidc, an exchanged key and a proxy key to key, and an unknown key returns invalid_api_key](https://cdn.neonapi.io/public/guides/ai-gateway-proxy-oidc-session-auth/ai-gateway-proxy-oidc-session-auth-resolvers.png)

</TabItem>

</Tabs>

## Understand how the proxy authenticates callers

For each credential a caller sends, the base proxy tries its resolvers in order. The first one that returns a caller wins. `sessionJwt` takes tokens whose issuer is your branch's Managed Better Auth URL. `trustedOidc` takes tokens from an issuer in the `trusted_issuers` table, and it rejects any other JWT. A token that isn't a JWT falls through to the base `proxyKeys` resolver. Policies, forwarding, and usage then run as in the base proxy. The caller's `userId` and `team` come from the token:

<InlineSvg src="/docs/guides/ai-gateway-proxy-oidc-session-auth/ai-gateway-proxy-oidc-session-auth-flow.svg" title="A browser app sends a Managed Better Auth session JWT, a Vercel Function sends its OIDC token, and a coding agent sends a session JWT, an exchanged key, or a proxy key to the AI Gateway proxy on Neon Functions. The proxy answers CORS preflight requests, then tries the sessionJwt, trustedOidc, and proxyKeys resolvers in order. sessionJwt verifies the token against the branch's Managed Better Auth keys, trustedOidc reads the trusted_issuers table and verifies the token against Vercel's keys, and proxyKeys reads the proxy_keys table. The proxy forwards the request with the injected gateway token to the Neon AI Gateway paths for Chat Completions, Responses, Anthropic Messages, Gemini, embeddings, and models, and streams the reply back." />

The order comes from one line in `src/resolvers.ts`:

```ts filename="src/resolvers.ts"
export const resolvers: Resolver[] = [sessionJwt, trustedOidc, proxyKeys];
```

## Prerequisites

- A [Neon](https://console.neon.tech/signup) account with [AI Gateway prepaid credits](/docs/ai-gateway/prepaid-credits)
- The [Neon CLI](/docs/cli/install), installed with `npm i -g neon@latest`, and Node.js 24
- `jq`, which the terminal examples use to read JSON
- For the Vercel sections, a [Vercel](https://vercel.com) account and the [Vercel CLI](https://vercel.com/docs/cli)

The example already includes the proxy from the [base proxy guide](/guides/ai-gateway-proxy-neon-functions). That guide covers how the proxy forwards requests and reads token usage.

<Steps>

## Create the Neon Function app

Clone the example and install its dependencies:

```bash filename="Terminal"
git clone https://github.com/rishi-raj-jain/neon-ai-gateway-proxy-oidc-session-auth
cd neon-ai-gateway-proxy-oidc-session-auth
npm install
```

It installs these four dependencies:

- `jose` to verify each token against the public keys its issuer publishes as a JSON Web Key Set (JWKS)
- `hono` for the proxy's routes and its CORS middleware
- `pg` to read the `trusted_issuers` and `proxy_keys` tables
- `@neon/functions` for the `waitUntil` and `attachDatabasePool` helpers the proxy uses on Neon Functions

Then copy the environment variable file:

```bash filename="Terminal"
cp .env.example .env.local
```

The repo is the base proxy with one module added. `src/policies/token-auth.ts` holds the two resolvers, the CORS middleware, and two routes. One line in each of `src/resolvers.ts`, `src/middleware.ts`, and `src/policies.ts` registers them.

## Link the project and create the tables

Link the directory to a Neon project in a [region that supports AI Gateway](/docs/ai-gateway/overview). The link writes the branch's variables, including `DATABASE_URL`, into `.env.local`:

```bash filename="Terminal"
neon link
```

Create the base proxy's tables and the trusted issuers table:

```bash filename="Terminal"
neon psql -- -f schema.sql
neon psql -- -f schema-token-auth.sql
```

`schema-token-auth.sql` creates the table that lists the workloads the proxy trusts:

```sql filename="schema-token-auth.sql"
CREATE TABLE IF NOT EXISTS trusted_issuers (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name       text NOT NULL,
  issuer     text NOT NULL,
  jwks_url   text NOT NULL,
  audience   text NOT NULL,
  claims     jsonb NOT NULL CHECK (jsonb_typeof(claims) = 'object' AND claims <> '{}'),
  team       text,
  created_at timestamptz NOT NULL DEFAULT now(),
  revoked_at timestamptz
);
```

Each row trusts one issuer for one audience. The `claims` column maps a claim name to the values it accepts, and a token must match every claim that its row lists. A row with empty `claims` would admit every token for its issuer and audience. For Vercel, that means every project in the team. The `CHECK` constraint rejects empty `claims` for that reason. The row's `name` and `team` become the caller's name and team.

## Set the allowed origins

`neon.ts` turns on Managed Better Auth for the branch and declares `CORS_ORIGINS`, the origins of the pages that call the proxy. Before you deploy, change the value to your pages' origins:

```ts filename="neon.ts"
  aiGateway: true,
  auth: true,
  functions: {
    proxy: {
      name: 'AI Gateway proxy',
      source: './src/index.ts',
      env: {
        CORS_ORIGINS: { value: 'http://localhost:5173', required: true, type: 'config' },
      },
    },
```

With `auth: true`, Neon injects `NEON_AUTH_BASE_URL` and `NEON_AUTH_JWKS_URL` into the function. The [environment variables](/docs/compute/functions/environment-variables#neon-injected-variables) page lists them. `CORS_ORIGINS` is a config variable because an origin list isn't secret. It takes several origins separated by commas.

## Deploy the proxy

Deploy the function, the Auth settings, and the variable:

```bash filename="Terminal"
neon deploy
```

The command deploys to the linked branch and prints the function URL:

```text
Function URLs
  • proxy: https://br-purple-hill-bow991hd-proxy.compute.c-11.us-east-2.aws.neon.tech/
```

Save the URL from your deploy output in your shell, because the commands in this guide use it:

```bash filename="Terminal"
export PROXY_URL=https://your-proxy.example.com
```

## Create a proxy key and check it

Create a proxy key for your local tools. `scripts/keys.ts` prints the key once, then stores only a hash of it:

```bash filename="Terminal"
node --env-file=.env.local scripts/keys.ts create --name laptop-dev --user u_dev --team platform
```

Paste the key at the prompt so it stays out of your shell history. Then ask the proxy which caller it resolves for that key:

```bash filename="Terminal"
read -rs PROXY_KEY && export PROXY_KEY
curl -s "$PROXY_URL/_proxy/token-auth/whoami" -H "Authorization: Bearer $PROXY_KEY" | jq
```

```json
{
  "keyId": "3f9a1c2e",
  "name": "laptop-dev",
  "userId": "u_dev",
  "team": "platform",
  "source": "key",
  "meta": {}
}
```

The `source` field shows which resolver matched, and `key` means a proxy key. To list and revoke keys, see [Manage proxy keys](/guides/ai-gateway-proxy-neon-functions#manage-proxy-keys) in the base guide.

</Steps>

## Accept Managed Better Auth sessions

Managed Better Auth issues a JWT for each signed-in session. It's signed with EdDSA and valid for 15 minutes, as the [JWT plugin](/docs/auth/guides/plugins/jwt) docs describe. The proxy reads the JWT from any of its three auth headers. So the OpenAI, Anthropic, and Google Gen AI SDKs can each send it as their API key.

The `sessionJwt` resolver in `src/policies/token-auth.ts` accepts these tokens. It verifies each token before it uses any claim:

```ts filename="src/policies/token-auth.ts"
export const sessionJwt: Resolver = {
  name: 'session-jwt',
  async resolve(token) {
    if (!authOrigin || issuerOf(token) !== authOrigin) return null;
    const claims = await verify(token, process.env.NEON_AUTH_JWKS_URL!, {
      issuer: authOrigin,
      audience: authOrigin,
      algorithms: ['EdDSA'],
    });
    // o is the session's active organization, or null when it has none.
    const org = claims.o as { id: string; slug: string; role: string } | null | undefined;
    return withTokenExpiry(claims, {
      keyId: `jwt:${claims.sub}`,
      name: String(claims.email ?? claims.sub),
      userId: claims.sub,
      team: org?.slug,
      source: 'jwt',
      meta: { email: claims.email, orgId: org?.id, orgRole: org?.role },
    });
  },
};
```

The resolver verifies the JWT against `NEON_AUTH_JWKS_URL`. It sets the issuer and audience to the origin of `NEON_AUTH_BASE_URL` and pins the algorithm to EdDSA, as the [JWT plugin](/docs/auth/guides/plugins/jwt#verify-a-token) describes. It maps `sub` to `userId` and the slug of the session's active organization to `team`. `withTokenExpiry` records the token's `exp` so the exchange route can cap a key's lifetime.

### Get a session token from a terminal

`neon deploy` pulled `NEON_AUTH_BASE_URL` into `.env.local`. Export it, then sign up a user with the Auth API. The API saves the session cookie in `session.txt`. `umask 077` makes that file readable only by you, and the repo's `.gitignore` keeps it out of git:

```bash filename="Terminal"
export $(grep ^NEON_AUTH_BASE_URL= .env.local)
read -rs -p 'Password: ' PASSWORD; echo
(umask 077; curl -s -c session.txt -o /dev/null "$NEON_AUTH_BASE_URL/sign-up/email" \
  -H 'Origin: http://localhost:5173' -H 'Content-Type: application/json' \
  -d "{\"name\": \"Alice\", \"email\": \"alice@example.com\", \"password\": \"$PASSWORD\"}")
```

If the user already exists, send the same request to `/sign-in/email` without `name`. The Auth API rejects sign-ups and organization requests that have no `Origin` header. The examples send one that Managed Better Auth accepts, while `allowLocalhost` is on. Next, read a JWT for the session from the `/token` endpoint of Better Auth's [JWT plugin](https://www.better-auth.com/docs/plugins/jwt), and check which caller the proxy sees:

```bash filename="Terminal"
export SESSION_JWT=$(curl -s -b session.txt "$NEON_AUTH_BASE_URL/token" | jq -r .token)
curl -s "$PROXY_URL/_proxy/token-auth/whoami" -H "Authorization: Bearer $SESSION_JWT" | jq
```

```json
{
  "keyId": "jwt:0f6c1a52-3b9e-4c8a-9d27-5e1f4b7a8c90",
  "name": "alice@example.com",
  "userId": "0f6c1a52-3b9e-4c8a-9d27-5e1f4b7a8c90",
  "source": "jwt",
  "meta": {
    "email": "alice@example.com"
  }
}
```

When the old token expires, run the `export SESSION_JWT` line again. That works for as long as the session in `session.txt` lasts.

### Map organizations to teams

A session can have an active organization from the [Organization plugin](/docs/auth/guides/plugins/organization). When it does, the JWT carries that organization in the `o` claim, and `sessionJwt` sets the caller's `team` to the organization's slug. Policies from the other proxy guides that read `ctx.caller.team` then apply per organization. Creating an organization makes it the session's active one:

```bash filename="Terminal"
curl -s -b session.txt "$NEON_AUTH_BASE_URL/organization/create" \
  -H 'Origin: http://localhost:5173' -H 'Content-Type: application/json' \
  -d '{"name": "Acme", "slug": "acme"}' | jq -c '{slug, name}'
export SESSION_JWT=$(curl -s -b session.txt "$NEON_AUTH_BASE_URL/token" | jq -r .token)
curl -s "$PROXY_URL/_proxy/token-auth/whoami" -H "Authorization: Bearer $SESSION_JWT" | jq -c '{name, team, meta}'
```

```json
{"slug":"acme","name":"Acme"}
{"name":"alice@example.com","team":"acme","meta":{"email":"alice@example.com","orgId":"5c2e8f14-7a3b-4d9e-b6c1-2f8a9d0e3b47","orgRole":"owner"}}
```

The JWT plugin docs say the role in `o` is read when a token is issued. A role change, then, reaches the proxy with the next token. To switch organizations in a browser app, call `authClient.organization.setActive()`.

### Call the proxy from Node.js

A server that receives a user's JWT, or a script that signs in as above, can pass that JWT as the API key. `examples/node` has one script for each SDK. Install its dependencies, then run a script with `PROXY_URL` and `SESSION_JWT` set:

```bash filename="Terminal"
cd examples/node
npm install
node openai-session.mjs
```

```js filename="examples/node/openai-session.mjs"
import OpenAI from 'openai';

const client = new OpenAI({
  apiKey: process.env.SESSION_JWT,
  baseURL: `${process.env.PROXY_URL}/v1`,
});

const stream = await client.chat.completions.create({
  model: 'gpt-5-4-mini',
  messages: [{ role: 'user', content: 'Name one Postgres extension in a sentence.' }],
  stream: true,
});
for await (const chunk of stream) process.stdout.write(chunk.choices[0]?.delta?.content ?? '');
console.log();
```

`anthropic-session.mjs` and `genai-session.mjs` make the same call with the Anthropic SDK and the Google Gen AI SDK. `ai-sdk-session.mjs` passes the JWT to the AI SDK through `getToken`. That option needs `@neon/ai-sdk-provider` 1.10.0 or later. It takes precedence over `apiKey`, so a long-running process can fetch a new JWT without restarting.

### Call the proxy from a browser

A page on another origin calls the proxy cross-origin, so that page's origin has to be in `CORS_ORIGINS`. The `cors` middleware in `src/policies/token-auth.ts` answers preflight requests from those origins. It sends no `Access-Control-Allow-Origin` header to any other origin, so the browser blocks those calls:

```ts filename="src/policies/token-auth.ts"
// Browser callers: answer preflight requests from the origins in CORS_ORIGINS.
export const cors = honoCors({
  origin: (process.env.CORS_ORIGINS ?? '').split(',').filter(Boolean),
  allowMethods: ['GET', 'POST'],
  exposeHeaders: ['x-proxy-request-id'],
  maxAge: 600,
});
```

`examples/browser` is a page that signs in with the Managed Better Auth client and streams a reply with the AI SDK. Install its dependencies and copy its environment variable file:

```bash filename="Terminal"
cd examples/browser
npm install
cp .env.example .env.local
```

Set `VITE_NEON_AUTH_URL` to the `NEON_AUTH_BASE_URL` value from the proxy's `.env.local`, and `VITE_PROXY_URL` to the proxy URL:

```bash filename="examples/browser/.env.local"
VITE_NEON_AUTH_URL=https://your-auth-url.example.com/neondb/auth
VITE_PROXY_URL=https://your-proxy.example.com
```

Start the page on Vite's default port, which matches the origin in `CORS_ORIGINS`:

```bash filename="Terminal"
npm run dev
```

Open `http://localhost:5173`, sign in as the user you created, and send a prompt. Here's the part of `examples/browser/main.ts` that creates the auth client and the provider:

```ts filename="examples/browser/main.ts"
const auth = createAuthClient(import.meta.env.VITE_NEON_AUTH_URL, {
  adapter: BetterAuthVanillaAdapter({ fetchOptions: { credentials: 'include' } }),
});

// getToken runs before each model request. getSession() returns the session's
// current JWT in data.session.token.
const neon = createNeon({
  baseURL: import.meta.env.VITE_PROXY_URL,
  getToken: async () => {
    const { data } = await auth.getSession();
    if (!data) throw new Error('Sign in first');
    return data.session.token;
  },
});
```

- `credentials: 'include'` sends the session cookie to the Auth URL. That URL is on another origin, so `getSession()` needs this setting to find the session, as the [JWT plugin](/docs/auth/guides/plugins/jwt#using-the-sdk-method) docs describe.
- `getToken` asks for the session before each model request. That way, the page sends a current JWT even after the previous one expires.
- The `streamText` call passes `onError` so that a failed request shows up in the page. `textStream` ends without throwing when a request fails, which is why that callback is needed.

When you deploy the page, add its origin to `CORS_ORIGINS` and to `trustedOrigins` in the `auth` block of `neon.ts`. The [neon.ts reference](/docs/reference/neon-ts#auth) covers both. For a React chat app with sign-in screens, see [Build an LLM proxy with Neon Functions, Neon AI Gateway, and Managed Better Auth](/guides/llm-proxy-neon-functions).

## Accept Vercel OIDC tokens

Vercel issues an OIDC token to each Vercel Function invocation in the `x-vercel-oidc-token` request header, and `getVercelOidcToken()` from `@vercel/oidc` reads it, as the [Vercel OIDC reference](https://vercel.com/docs/oidc/reference) describes. The token's claims name the team, the project, and the environment. So one row in `trusted_issuers` can admit a project's production and preview deployments, and no other project. Think of each row as a guest list for one project.

`trustedOidc` in `src/policies/token-auth.ts` checks these tokens against the rows in `trusted_issuers`. Its first part runs the issuer, signature, audience, and claim checks in that order:

```ts filename="src/policies/token-auth.ts"
export const trustedOidc: Resolver = {
  name: 'trusted-oidc',
  async resolve(token) {
    const iss = issuerOf(token);
    if (!iss) return null;
    const rows = (await trustRows()).filter((r) => r.issuer === iss);
    if (rows.length === 0)
      throw new AuthError(401, `Issuer ${iss} isn't trusted`, 'untrusted_issuer');

    const claims = await verify(token, rows[0].jwks_url, {
      issuer: iss,
      algorithms: ['RS256', 'ES256'],
    });
    const audiences = [claims.aud ?? []].flat();
    const forUs = rows.filter((r) => audiences.includes(r.audience));
    if (forUs.length === 0)
      throw new AuthError(401, `Token audience ${audiences} isn't accepted`, 'invalid_audience');

    // Each claim a row lists must be a string claim equal to one of the row's values.
    const row = forUs.find((r) =>
      Object.entries(r.claims).every(
        ([claim, allowed]) =>
          typeof claims[claim] === 'string' && [allowed].flat().includes(claims[claim])
      )
    );
    if (!row)
      throw new AuthError(403, `No trusted issuer allows ${claims.sub}`, 'workload_not_allowed');
```

The resolver picks the rows for the token's issuer and verifies the token against that issuer's JWKS. Then it takes the first row whose audience and claims match. A token from an issuer with no row, or with an audience that no row lists, gets a `401`. A token that passes verification but that no row allows gets a `403`.

### Trust a Vercel project

The Vercel Function routes are in `examples/vercel`, which deploys as a Vercel project. You can also copy its `api` routes into your app. For the example, install its dependencies, link the directory to your Vercel project, and read the project ID and the team ID (`orgId`) from `.vercel/project.json`:

```bash filename="Terminal"
cd examples/vercel
npm install
vercel link
jq -c '{projectId, orgId}' .vercel/project.json
```

```json
{"projectId":"prj_a1b2c3d4e5f6g7h8i9j0k1l2","orgId":"team_a1b2c3d4e5f6g7h8i9j0k1l2"}
```

From the repo root, add a row with `examples/vercel/trust-vercel.sql`. Pass your team slug (the `<team-slug>` in your Vercel team's URL), both IDs, the proxy URL, and the environments to accept. Each one goes in as a variable:

```bash filename="Terminal"
neon psql -- -v name=vercel:pxo-oidc-test -v team=web -v team_slug=acme \
  -v team_id=team_a1b2c3d4e5f6g7h8i9j0k1l2 -v project_id=prj_a1b2c3d4e5f6g7h8i9j0k1l2 \
  -v proxy_url="$PROXY_URL" -v environments='["production"]' \
  -f examples/vercel/trust-vercel.sql
```

The file inserts one row from those values:

```sql filename="examples/vercel/trust-vercel.sql"
INSERT INTO trusted_issuers (name, issuer, jwks_url, audience, claims, team)
VALUES (
  :'name',
  'https://oidc.vercel.com/' || :'team_slug',
  'https://oidc.vercel.com/' || :'team_slug' || '/.well-known/jwks',
  :'proxy_url',
  jsonb_build_object(
    'owner_id', jsonb_build_array(:'team_id'),
    'project_id', jsonb_build_array(:'project_id'),
    'environment', :'environments'::jsonb
  ),
  :'team'
);
```

The values in the row follow [Vercel's OIDC docs](https://vercel.com/docs/oidc/api):

- `issuer` and `jwks_url` use your team's issuer. The app asks for its token with a custom audience. Vercel says a token like that always has the team issuer, whichever issuer mode the project uses.
- `audience` is the proxy URL. Without a custom audience, a token's audience is `https://vercel.com/<team-slug>`. That's the same for every service your deployments call, so any of those services could replay the token to the proxy.
- `claims` matches the team and project by ID. Vercel says the `owner`, `project`, and `sub` claims change when you rename the team or the project, so a match by name would break.

### Call the proxy from a Vercel Function

The route in `examples/vercel/api/chat.ts` streams a reply with the AI SDK:

```ts filename="examples/vercel/api/chat.ts"
import { createNeon } from '@neon/ai-sdk-provider';
import { getVercelOidcToken } from '@vercel/oidc';
import { streamText } from 'ai';

// getToken runs before each request, so every call sends a current token
// issued for the proxy's URL.
const neon = createNeon({
  baseURL: process.env.AI_PROXY_URL,
  getToken: () => getVercelOidcToken({ audience: process.env.AI_PROXY_URL }),
});

export async function GET(request: Request) {
  const prompt = new URL(request.url).searchParams.get('q') ?? 'Say hello in five words.';
  const result = streamText({ model: neon('claude-haiku-5-5'), prompt });
  return result.toTextStreamResponse();
}
```

`api/openai.ts` makes the same call with the OpenAI SDK. Vercel's docs say the token is available only during a request, and that you shouldn't cache what `getVercelOidcToken()` returns. So the AI SDK route reads the token in `getToken`, and the OpenAI SDK route reads it inside the request. The routes don't check who calls them. In your app, check the signed-in user in each route before it calls the proxy. In `examples/vercel`, add the proxy URL as `AI_PROXY_URL`, the only variable the app needs, and deploy to production:

```bash filename="Terminal"
vercel env add AI_PROXY_URL production
vercel deploy --prod
```

Save the production URL that `vercel deploy --prod` prints as `APP_URL`, and call the route:

```bash filename="Terminal"
export APP_URL=<production-url>
curl -sN "$APP_URL/api/chat?q=Name+three+Postgres+index+types+in+one+sentence."
```

```text
B-tree, Hash, and GIN (Generalized Inverted Index) are three PostgreSQL index types.
```

To see which caller the proxy resolves for the deployment, call `api/whoami.ts`. It sends the deployment's token to `whoami`:

```bash filename="Terminal"
curl -s "$APP_URL/api/whoami" | jq
```

```json
{
  "keyId": "oidc:1",
  "name": "vercel:pxo-oidc-test",
  "team": "web",
  "source": "oidc",
  "meta": {
    "sub": "owner:acme:project:pxo-oidc-test:environment:production",
    "owner_id": "team_a1b2c3d4e5f6g7h8i9j0k1l2",
    "project_id": "prj_a1b2c3d4e5f6g7h8i9j0k1l2",
    "environment": "production"
  }
}
```

The `name` and `team` come from the row. A `source` of `oidc` shows that `trustedOidc` matched the token.

### Allow preview deployments

The row lists only `production`. A preview deployment's token still passes the signature, issuer, and audience checks, and then it gets a `403`. Add `AI_PROXY_URL` for the preview environment and deploy a preview. If [Deployment Protection](https://vercel.com/docs/deployment-protection) covers previews, call the preview with `vercel curl`, which gets past the protection:

```bash filename="Terminal"
vercel env add AI_PROXY_URL preview
vercel deploy
vercel curl /api/whoami --deployment <preview-url> -- -s
```

```json
{"error":{"message":"No trusted issuer allows owner:acme:project:pxo-oidc-test:environment:preview","type":"permission_error","code":"workload_not_allowed"}}
```

To allow previews, run `examples/vercel/set-environments.sql` from the repo root with the row's name and its new environments:

```bash filename="Terminal"
neon psql -- -v name=vercel:pxo-oidc-test -v environments='["production", "preview"]' \
  -f examples/vercel/set-environments.sql
```

```sql filename="examples/vercel/set-environments.sql"
UPDATE trusted_issuers
   SET claims = jsonb_set(claims, '{environment}', :'environments'::jsonb)
 WHERE name = :'name';
```

Each isolate caches the rows for 30 seconds. The preview's `whoami` shows `"environment": "preview"` within that time. The same 30-second delay applies when you set `revoked_at` on a row to stop trusting a project.

### Use development tokens locally

`vercel env pull` writes a `VERCEL_OIDC_TOKEN` for the development environment to `.env.local`. Vercel's docs say that token expires after 12 hours. Its claims also include `user_id`, the Vercel user the token was issued to. `trustedOidc` maps that claim to the caller's `userId`. A separate row gives development traffic its own caller name and team. From the repo root, add that row with the same file:

```bash filename="Terminal"
neon psql -- -v name=vercel:pxo-oidc-test:development -v team=dev -v team_slug=acme \
  -v team_id=team_a1b2c3d4e5f6g7h8i9j0k1l2 -v project_id=prj_a1b2c3d4e5f6g7h8i9j0k1l2 \
  -v proxy_url="$PROXY_URL" -v environments='["development"]' \
  -f examples/vercel/trust-vercel.sql
```

`examples/vercel/dev-whoami.ts` gets the token with the same helper the routes use:

```ts filename="examples/vercel/dev-whoami.ts"
import { getVercelOidcToken } from '@vercel/oidc';

const token = await getVercelOidcToken({ audience: process.env.AI_PROXY_URL });
const res = await fetch(`${process.env.AI_PROXY_URL}/_proxy/token-auth/whoami`, {
  headers: { Authorization: `Bearer ${token}` },
});
console.log(res.status, await res.text());
```

In `examples/vercel`, add `AI_PROXY_URL` for development, pull the variables, and run the script with Node.js. The `--env-file` flag loads `.env.local`:

```bash filename="Terminal"
vercel env add AI_PROXY_URL development
vercel env pull
node --env-file=.env.local dev-whoami.ts
```

```text
200 {"keyId":"oidc:2","name":"vercel:pxo-oidc-test:development","userId":"a1B2c3D4e5F6g7H8i9J0k1L2","team":"dev","source":"oidc","meta":{"sub":"owner:acme:project:pxo-oidc-test:environment:development",...}}
```

Outside a request, `getVercelOidcToken()` reads `VERCEL_OIDC_TOKEN` from the environment. When you pass an `audience`, it exchanges that token for one issued for the proxy URL. When the token expires, run `vercel env pull` again.

### Serve apps whose database uses OIDC token authentication

Neon Functions don't work yet with a database that uses token authentication, as the [Limitations](/docs/guides/vercel-oidc#limitations) list says. So deploy the proxy in a Neon project whose database uses password authentication, and trust the Vercel project in that project's `trusted_issuers` table. The app then connects to its database with `getIntegrationToken('neon')` and calls the proxy with `getVercelOidcToken()`. That way, it stores no credential for either one.

## Use session tokens with coding agents

Claude Code runs its `apiKeyHelper` command again after five minutes, and again when a request fails with `401` or `403`. The [Claude Code guide](/guides/claude-code-neon-ai-gateway#configure-claude-code-to-use-the-gateway) describes this. A helper that reads a JWT from your session sends each request as you, and no proxy key sits on disk. Sign in once and save the session cookie in a file that only you can read:

```bash filename="Terminal"
mkdir -p ~/.config/ai-proxy
read -rs -p 'Password: ' PASSWORD; echo
(umask 077; curl -s -c ~/.config/ai-proxy/session.txt -o /dev/null "$NEON_AUTH_BASE_URL/sign-in/email" \
  -H 'Origin: http://localhost:5173' -H 'Content-Type: application/json' \
  -d "{\"email\": \"alice@example.com\", \"password\": \"$PASSWORD\"}")
```

Then point Claude Code at the proxy's Anthropic path in `~/.claude/settings.json`, with your Auth URL in the helper command:

```json filename="~/.claude/settings.json"
{
  "apiKeyHelper": "curl -s -b ~/.config/ai-proxy/session.txt https://your-auth-url.example.com/neondb/auth/token | jq -r .token",
  "env": {
    "ANTHROPIC_BASE_URL": "https://your-proxy.example.com/anthropic"
  }
}
```

The cookie file keeps you signed in until the session ends, so treat it like a password. Other coding agents can use a proxy key, as the [base proxy guide](/guides/ai-gateway-proxy-neon-functions) shows. For a short session, they can also use a key from the exchange route in the next section. That key expires with the token it came from.

## Exchange a token for a proxy key that expires

An exchanged key is a proxy key, so you can revoke it before it expires. You can't do that with a JWT. Send your token to the `exchange` route, with the key's lifetime in seconds as `expires_in`, up to an hour:

```bash filename="Terminal"
export EXCHANGED_KEY=$(curl -s -X POST "$PROXY_URL/_proxy/token-auth/exchange" \
  -H "Authorization: Bearer $SESSION_JWT" -H 'Content-Type: application/json' \
  -d '{"expires_in": 3600}' | jq -r .access_token)
curl -s "$PROXY_URL/_proxy/token-auth/whoami" -H "Authorization: Bearer $EXCHANGED_KEY" | jq -c '{source, name, team, meta}'
```

```json
{"source":"key","name":"alice@example.com","team":"acme","meta":{"email":"alice@example.com","orgId":"5c2e8f14-7a3b-4d9e-b6c1-2f8a9d0e3b47","orgRole":"owner","exchangedFrom":"jwt:0f6c1a52-3b9e-4c8a-9d27-5e1f4b7a8c90"}}
```

The key keeps the caller's name, user, and team, so policies that read `userId` or `team` treat it as the same caller. `meta.exchangedFrom` records the caller ID of the token it came from. Its row in `proxy_keys` has `expires_at` set, and the base `proxyKeys` resolver stops accepting it at that time.

If the token expires before the requested lifetime ends, the key expires with the token, and the response's `expires_in` shows the shorter lifetime. A key from a session JWT lasts 15 minutes at most. The route accepts only session and workload tokens, so an exchanged key can't be swapped for a new one.

Pass the key to a tool that reads one from the environment. Claude Code without `apiKeyHelper` is one example:

```bash filename="Terminal"
ANTHROPIC_BASE_URL="$PROXY_URL/anthropic" ANTHROPIC_AUTH_TOKEN="$EXCHANGED_KEY" \
  claude -p "Reply with one word: ready" --model claude-haiku-5-5
```

The exchange route in `src/policies/token-auth.ts` sets that lifetime:

```ts filename="src/policies/token-auth.ts"
      // The requested lifetime, from 60 seconds to MAX_EXCHANGE_SECONDS, cut short
      // when the token expires sooner.
      const now = Math.floor(Date.now() / 1000);
      const tokenLeft = (tokenExpiry.get(caller) ?? Infinity) - now;
      const seconds = Math.min(Math.max(requested, 60), MAX_EXCHANGE_SECONDS, tokenLeft);
```

To change the longest lifetime, edit `MAX_EXCHANGE_SECONDS` in the same file.

## Test on a preview branch

Each branch has its own Managed Better Auth URL. A token issued on one branch isn't valid on another, as the [Branching authentication](/docs/auth/branching-authentication) docs describe. A branch also gets its own proxy deployment, plus a copy of the `trusted_issuers` rows.

<Steps>

Back up `.env.local`, then check out a new branch:

```bash filename="Terminal"
cp .env.local .env.local.main
neon checkout preview/token-auth --create
```

With `--create`, `neon checkout` makes the branch and applies `neon.ts` to it. That deploys the proxy to the branch. The command also fills `.env.local` with the branch's variables, including `NEON_AUTH_BASE_URL`:

```text
Created branch preview/token-auth (br-crimson-mode-borbibuv) from neon.ts policy.
```

---

The branch starts with a copy of the parent's users. Sign in on the branch's Auth URL with the same user, then send a token from each branch to that branch's proxy:

```bash filename="Terminal"
export BRANCH_PROXY_URL=$(neon functions get proxy -o json | jq -r .invocation_url | sed 's:/$::')
export $(grep ^NEON_AUTH_BASE_URL= .env.local)
(umask 077; curl -s -c branch-session.txt -o /dev/null "$NEON_AUTH_BASE_URL/sign-in/email" \
  -H 'Origin: http://localhost:5173' -H 'Content-Type: application/json' \
  -d "{\"email\": \"alice@example.com\", \"password\": \"$PASSWORD\"}")
BRANCH_JWT=$(curl -s -b branch-session.txt "$NEON_AUTH_BASE_URL/token" | jq -r .token)
curl -s "$BRANCH_PROXY_URL/_proxy/token-auth/whoami" -H "Authorization: Bearer $BRANCH_JWT" | jq -c '{source, name}'
curl -s "$BRANCH_PROXY_URL/_proxy/token-auth/whoami" -H "Authorization: Bearer $SESSION_JWT" | jq -c .error
```

```json
{"source":"jwt","name":"alice@example.com"}
{"message":"Issuer https://ep-restless-sunset-borgetqj.neonauth.c-11.us-east-2.aws.neon.tech isn't trusted","type":"authentication_error","code":"untrusted_issuer"}
```

The branch proxy checks the issuer against the branch's Auth URL. That's why it rejects the main branch's token.

---

The copied `trusted_issuers` rows still list the main proxy's URL as their audience. To trust Vercel tokens issued for the branch proxy, update the copies on the branch. That leaves the main branch's rows unchanged:

```bash filename="Terminal"
neon psql -- -c "UPDATE trusted_issuers SET audience = '$BRANCH_PROXY_URL'"
```

---

To clean up, check out the main branch again, delete the preview branch, put the saved `.env.local` back, and delete the branch's cookie file:

```bash filename="Terminal"
neon checkout main
neon branches delete preview/token-auth
mv .env.local.main .env.local
rm branch-session.txt
```

If you created the project in the Neon Console, run `neon checkout production` instead.

</Steps>

## Troubleshooting

<details>
<summary>401 Token expired</summary>

Session JWTs expire after 15 minutes. Read a new one from `/token` or `authClient.getSession()`. Or pass a function as `getToken` to `@neon/ai-sdk-provider`, and it gets a fresh one before each request.

</details>

<details>
<summary>401 Issuer https://ep-restless-sunset-borgetqj.neonauth.c-11.us-east-2.aws.neon.tech isn't trusted</summary>

The session JWT comes from another branch's Managed Better Auth. For example, a main branch token went to a preview branch's proxy. Sign in on the Auth URL of the proxy's branch. If every session JWT gets this error, Auth isn't on for the proxy's branch. Check that `neon.ts` has `auth: true`, then deploy again.

</details>

<details>
<summary>401 Issuer https://oidc.vercel.com/acme isn't trusted</summary>

No row in `trusted_issuers` has this issuer, or the row has `revoked_at` set. Check the team slug in the row. Vercel's docs say a token requested without an `audience` from a project in global issuer mode has the issuer `https://oidc.vercel.com`. Request the token with `audience` instead, which always uses the team issuer.

</details>

<details>
<summary>401 Token audience https://vercel.com/acme isn't accepted</summary>

The route called `getVercelOidcToken()` without `audience`, so the token got the default audience. Pass `{ audience: process.env.AI_PROXY_URL }`. Also check that the row's `audience` is the same URL, with no trailing slash.

</details>

<details>
<summary>403 No trusted issuer allows owner:acme:project:pxo-oidc-test:environment:preview</summary>

The token is valid, but no row lists its environment, team ID, or project ID. Add the environment to the row's `claims`, as [Allow preview deployments](#allow-preview-deployments) shows. Then wait 30 seconds for the cache.

</details>

<details>
<summary>has been blocked by CORS policy: Response to preflight request doesn't pass access control check</summary>

The page's origin isn't in `CORS_ORIGINS`. The browser console shows this error, and the page shows `TypeError: Failed to fetch`. Add the exact origin to `CORS_ORIGINS` in `neon.ts`, with its scheme and port and no trailing slash. Then deploy again.

</details>

<details>
<summary>403 Only session and workload tokens can be exchanged</summary>

The request to `exchange` sent a proxy key. Send the session JWT or the Vercel token instead.

</details>

<details>
<summary>401 Missing, invalid, or revoked proxy key</summary>

An exchanged key returns this error after its `expires_in` has passed. Exchange a new token for a new key.

</details>

## Frequently asked questions

<Faq>

<FaqItem question="Does Neon AI Gateway accept a Vercel OIDC token or a session JWT directly?">
No. The gateway accepts Neon credentials with the `ai_gateway:invoke` scope. The [Vercel OIDC limitations](/docs/guides/vercel-oidc#limitations) list AI Gateway among the services that don't accept a deployment's token yet. So the proxy verifies the token, then calls the gateway with the credential Neon injects into the function.
</FaqItem>

<FaqItem question="What happens to a user's JWT after they sign out?">
The proxy checks the signature, issuer, audience, and expiry. It doesn't look up the session. So a JWT issued before sign-out keeps working at the proxy until it expires, which takes at most 15 minutes. `/token` returns `401` once the session has ended, so no new JWT comes after sign-out.
</FaqItem>

<FaqItem question="How do I stop trusting a Vercel project?">
Set `revoked_at` on its row with `UPDATE trusted_issuers SET revoked_at = now() WHERE name = 'vercel:pxo-oidc-test'`. Each isolate reads the rows again within 30 seconds. Keys exchanged from its tokens are proxy keys, so revoke them with `scripts/keys.ts revoke`, or let them expire.
</FaqItem>

<FaqItem question="Can a caller skip the proxy and call the gateway directly?">
Yes, with a gateway credential. The proxy verifies tokens only on requests sent to it. Anyone who can create or reveal an AI Gateway credential in your organization can send requests to the gateway instead. See [the limits of a proxy](/guides/ai-gateway-proxy-neon-functions#understand-the-limits-of-a-proxy) in the base guide.
</FaqItem>

<FaqItem question="Can trusted_issuers hold issuers other than Vercel?">
The resolver reads the issuer, JWKS URL, audience, and claim rules from the row. It has no Vercel-specific code. A row for another issuer needs a JWKS URL and an audience. Its claims must be top-level strings, and its tokens must be signed with RS256 or ES256, the algorithms `trustedOidc` accepts. Check the issuer's docs for its claims.
</FaqItem>

</Faq>

## Next steps

- [Run an API-compatible proxy for Neon AI Gateway on Neon Functions](/guides/ai-gateway-proxy-neon-functions), for the resolver list, policy list, and `keys.ts` script that this guide builds on
- [Neon Functions authentication](/docs/compute/functions/authentication), for verifying callers in other functions
- [JWT plugin](/docs/auth/guides/plugins/jwt) and [Organization plugin](/docs/auth/guides/plugins/organization), for the claims in Managed Better Auth tokens
- [Connect from Vercel with OIDC tokens](/docs/guides/vercel-oidc), for databases that use token authentication
- [AI Gateway authentication](/docs/ai-gateway/authentication), for the credentials the gateway accepts

<NeedHelp/>
