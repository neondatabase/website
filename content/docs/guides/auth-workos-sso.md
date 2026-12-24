---
title: Implement SAML and OIDC SSO with WorkOS and Lakebase Postgres
subtitle: Sign customers in through their own identity provider, with users, organizations, and sessions in Lakebase Postgres
summary: >-
  WorkOS SSO integration with Lakebase Postgres for a B2B Next.js app. The app
  starts sign-in with the WorkOS SSO API using an organization ID found from the
  user's email domain, or a connection ID when the user starts from their
  identity provider. The callback checks state and the profile's organization,
  then saves the organization, the user, and a session in Postgres in one
  transaction with the Neon serverless driver. The WorkOS Sync Engine runs on
  the same Neon branch as a Neon Function and mirrors organization domains, SSO
  connections, and directory users into a workos schema, so the app finds
  organizations with SQL and ends the sessions of users their directory removes.
  Choose this guide when your app has its own sign-in and needs enterprise SSO
  per customer organization.
enableTableOfContents: true
updatedOn: '2026-12-24T12:06:52.929Z'
---

This guide walks you through adding enterprise single sign-on (SSO) to a B2B app with the [WorkOS SSO API](https://workos.com/docs/sso) and Lakebase Postgres.

- **Sign-in:** each customer connects their identity provider, such as Okta or Microsoft Entra ID, to a WorkOS [organization](https://workos.com/docs/reference/organization) over SAML or OIDC.
- **Users and sessions:** the SSO API returns a profile for each sign-in and leaves user records to your app, so the app saves organizations, users, and sessions in Postgres.
- **Directory changes:** the [WorkOS Sync Engine](https://workos.com/docs/events/data-syncing/database/neon) runs on your Neon branch as a Neon Function and mirrors SSO connections and directory users into Postgres, so the app can act on them with SQL.

If your app doesn't have its own sign-in yet, see [Authenticate Lakebase Postgres application users with WorkOS AuthKit](/docs/guides/auth-workos) instead. AuthKit includes SSO and manages users and sessions for you.

## Prerequisites

- Node.js 22.11 or later
- A [WorkOS](https://workos.com) account
- A [Neon](https://console.neon.tech/signup) account, the [Neon CLI](/docs/cli/install) 9.23.0 or later, and `psql`

## Understand the sign-in flow

1. The user enters a work email, and the app finds the WorkOS organization that verified the email's domain.
2. The app calls [Get Authorization URL](https://workos.com/docs/reference/sso/get-authorization-url) with the organization ID and a random `state` value, and WorkOS sends the user to their company's identity provider.
3. When a user opens the app from their identity provider instead, WorkOS sends them to the app's sign-in route with a `connection_id`, and the app starts the same flow with that connection. This is [IdP-initiated SSO](https://workos.com/docs/sso/login-flows/idp-initiated-sso).
4. WorkOS redirects to the app's callback with a code. The app exchanges the code for the user's [profile](https://workos.com/docs/reference/sso/profile), checks it, and saves the organization, the user, and a session in Postgres.

Every sign-in starts in the app, so every callback carries the `state` value the app created.

<InlineSvg src="/docs/guides/auth-workos-sso-flow.svg" title="The user enters a work email in the browser. The Next.js app finds the customer's WorkOS organization and starts WorkOS SSO with that organization, or with a connection when the user starts from their identity provider. WorkOS signs the user in through the customer's identity provider, such as Okta or Entra ID, over SAML or OIDC, and returns a code that the app exchanges for the user's profile. The app saves the organization, the user, and a session in Lakebase Postgres. The WorkOS Sync Engine runs as a Neon Function, reads WorkOS events every minute, and mirrors organization domains, SSO connections, and directory users into the workos schema of the same database." />

## Clone the Next.js application

The [example app](https://github.com/rishi-raj-jain/workos-sso-neon-example) already has the sign-in routes, the callback, sessions, and the Sync Engine function, so clone it and install its dependencies:

```bash shouldWrap
git clone https://github.com/rishi-raj-jain/workos-sso-neon-example
cd workos-sso-neon-example
npm install
```

It installs the following important dependencies:

- `@workos-inc/node` ([WorkOS Node SDK](https://workos.com/docs/sdks/node)) to start SSO and exchange the code for a profile
- `@neondatabase/serverless` ([Neon serverless driver](/docs/serverless/serverless-driver)) to query Postgres from Server Components, Server Actions, and Route Handlers
- `@workos/sync-postgres` (the [Sync Engine](https://github.com/workos/sync-engine)) for the Neon Function in `functions/workossync`

Then, copy the environment variable file:

```bash
cp .env.example .env.local
```

## Configure the WorkOS environment

Copy your client ID and API key from **API Keys** in the [WorkOS Dashboard](https://dashboard.workos.com), and add them to `.env.local` with the redirect URI:

```env filename=".env.local"
WORKOS_API_KEY=sk_test_...
WORKOS_CLIENT_ID=client_...
WORKOS_REDIRECT_URI=http://localhost:3000/callback
```

### Add the redirect URI and the initiate login URI

In the WorkOS Dashboard, open your application under **Applications** and go to the **Redirects** tab:

- Add `http://localhost:3000/callback` as a [redirect URI](https://workos.com/docs/sso/redirect-uris).
- Set **Initiate login URI** to `http://localhost:3000/sign-in`. WorkOS sends sign-ins that start at the identity provider to this URL, which the WorkOS docs call the [sign-in endpoint](https://workos.com/docs/sso/login-flows/idp-initiated-sso#configure-idp-initiated-sso).

### Test SSO without your own identity provider

Your staging environment includes a Test Organization with the verified domain `example.com` and an SSO connection to the [Test Identity Provider](https://workos.com/docs/sso/test-sso), so you can sign in without setting up Okta or Entra ID.

## Link the project with the Neon CLI

Create a project on Neon and link the directory to it. If you haven't authenticated the Neon CLI yet, run `neon login` first:

```bash shouldWrap
neon link --project-name workos-sso-neon --region-id aws-us-east-2
```

The command writes `DATABASE_URL` to `.env.local`. If you belong to more than one Neon organization, add `--org-id <org-id>`.

## Set up the database schema

The SSO API doesn't store users, so the app keeps them in Postgres. `sql/schema.sql` creates three tables:

```sql filename="sql/schema.sql"
-- Run with: neon psql -- -f sql/schema.sql
BEGIN;

-- One row per WorkOS organization that has signed in.
CREATE TABLE IF NOT EXISTS organizations (
  id text PRIMARY KEY, -- WorkOS organization ID (org_...)
  name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- One row per person per organization, written from the SSO profile.
CREATE TABLE IF NOT EXISTS users (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  organization_id text NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
  email text NOT NULL,
  workos_profile_id text NOT NULL,
  idp_id text NOT NULL,
  first_name text,
  last_name text,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_sign_in_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, email)
);

-- The session cookie holds a random token. Only its SHA-256 hash is stored.
CREATE TABLE IF NOT EXISTS sessions (
  token_hash text PRIMARY KEY,
  user_id bigint NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL
);

CREATE INDEX IF NOT EXISTS sessions_user_id_idx ON sessions (user_id);

COMMIT;
```

- `organizations` uses the WorkOS organization ID as its key.
- `users` has one row per person per organization, and a person who signs in to two customers' organizations gets a row in each.
- `sessions` stores a SHA-256 hash of each session cookie, so the rows can't be used as cookies.

Run the script:

```bash
neon psql -- -f sql/schema.sql
```

## Start SSO with an organization ID or a connection ID

`lib/sso.ts` starts every sign-in. It stores a random `state` value in a cookie for 10 minutes, together with the organization or connection the profile must come from, and returns the WorkOS authorization URL:

```ts filename="lib/sso.ts"
import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { clientId, redirectUri, workos } from "./workos";

export const STATE_COOKIE = "sso_state";

// Every sign-in starts here, with either an organization ID (the user
// entered a work email) or a connection ID (the user started from their
// identity provider). The cookie binds the callback to this browser and
// records which organization or connection the profile must come from.
export async function startSso(
  selector: { organization: string } | { connection: string },
  loginHint?: string,
) {
  const state = randomBytes(16).toString("base64url");
  const expected = "organization" in selector ? selector.organization : selector.connection;

  (await cookies()).set(STATE_COOKIE, `${state}:${expected}`, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 10,
  });

  return workos.sso.getAuthorizationUrl({ ...selector, clientId, redirectUri, state, loginHint });
}
```

The sign-in form calls a Server Action that finds the organization from the email domain and starts SSO with its ID. WorkOS calls the `organization` parameter the preferred one for SAML and OIDC connections. The email goes to the identity provider as a login hint:

```ts filename="app/actions.ts"
export async function signIn(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const domain = email.split("@")[1];
  if (!domain) redirect("/?error=invalid_email");

  const organization = await findOrganizationByDomain(domain);
  if (!organization) redirect("/?error=no_sso");

  redirect(await startSso({ organization }, email));
}
```

The initiate login URI, `/sign-in`, is a Route Handler. WorkOS adds a `connection_id` to the URL, and the app starts SSO with that connection:

```ts filename="app/sign-in/route.ts"
import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { startSso } from "@/lib/sso";

// The Initiate login URI in WorkOS Dashboard > Redirects. When a user opens the
// app from their identity provider, WorkOS sends them here with `connection_id`.
export async function GET(request: NextRequest) {
  const connection = request.nextUrl.searchParams.get("connection_id");
  if (!connection) redirect("/");

  redirect(await startSso({ connection }));
}
```

The SSO API also accepts a `provider` parameter for OAuth providers such as Google, which you configure for the whole WorkOS environment and not for each customer. The example doesn't use it.

## Exchange the code for a profile in the callback

`app/callback/route.ts` checks the callback before it trusts the profile:

```ts filename="app/callback/route.ts"
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const pending = request.cookies.get(STATE_COOKIE)?.value;

  // The identity provider or WorkOS can send an error instead of a code.
  const error = params.get("error");
  if (error) return home(request, error);

  const code = params.get("code");
  if (!code) return home(request, "missing_code");

  // Every sign-in starts in this app, so `state` must match the cookie.
  const [savedState, expected] = pending?.split(":") ?? [];
  if (!savedState || params.get("state") !== savedState) {
    return home(request, "invalid_state");
  }

  let profile;
  try {
    ({ profile } = await workos.sso.getProfileAndToken({ code, clientId }));
  } catch {
    // The code is single use and expires after 5 minutes.
    return home(request, "invalid_code");
  }

  // The profile must come from the organization or connection sign-in started with.
  const organizationId = profile.organizationId;
  if (!organizationId) return home(request, "no_organization");
  if (expected !== organizationId && expected !== profile.connectionId) {
    return home(request, "wrong_organization");
  }
```

- If the organization has no active SSO connection, WorkOS redirects to the callback with `error=organization_invalid` instead of a code.
- `state` must match the cookie, which stops a callback that didn't start in this browser.
- The code is valid for 5 minutes and works once, and a reused or expired code fails with `invalid_grant`.
- The profile must belong to the organization or connection that sign-in started with.

### Save the organization, user, and session in one transaction

The profile doesn't include the organization's name, so the callback reads it from WorkOS. Then it saves the organization and the user and creates a session in one transaction, and `sql.transaction()` sends all three statements to Postgres in one request:

```ts filename="app/callback/route.ts"
  const organization = await workos.organizations.getOrganization(organizationId);
  const { token, tokenHash } = newSessionToken();

  await sql.transaction([
    sql`
      INSERT INTO organizations (id, name)
      VALUES (${organization.id}, ${organization.name})
      ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name`,
    sql`
      INSERT INTO users (organization_id, email, workos_profile_id, idp_id, first_name, last_name)
      VALUES (${organizationId}, ${email}, ${profile.id}, ${profile.idpId},
              ${profile.firstName ?? null}, ${profile.lastName ?? null})
      ON CONFLICT (organization_id, email) DO UPDATE
        SET workos_profile_id = EXCLUDED.workos_profile_id,
            idp_id = EXCLUDED.idp_id,
            first_name = EXCLUDED.first_name,
            last_name = EXCLUDED.last_name,
            last_sign_in_at = now()`,
    sql`
      INSERT INTO sessions (token_hash, user_id, expires_at)
      SELECT ${tokenHash}, id, now() + make_interval(secs => ${SESSION_MAX_AGE})
        FROM users
       WHERE organization_id = ${organizationId} AND email = ${email}`,
  ]);
```

### Read the session on each request

Each request reads the session from Postgres, and `getSession()` in `lib/session.ts` looks up the cookie's hash and joins the user and organization:

```ts filename="lib/session.ts"
export async function getSession(): Promise<Session | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const [row] = await sql`
    SELECT u.id, u.email, u.first_name, u.last_name,
           o.id AS organization_id, o.name AS organization_name
      FROM sessions s
      JOIN users u ON u.id = s.user_id
      JOIN organizations o ON o.id = u.organization_id
     WHERE s.token_hash = ${hashToken(token)} AND s.expires_at > now()`;
  if (!row) return null;

  // End every session of a user the organization's directory has deactivated.
  if (await isDeprovisioned(row.organization_id, row.email)) {
    await sql`DELETE FROM sessions WHERE user_id = ${row.id}`;
    return null;
  }
```

Every query the page runs filters by the session's organization, so users only see their own organization's members:

```tsx filename="app/page.tsx"
  const [members, connections, directoryUsers] = await Promise.all([
    sql`
      SELECT email, first_name, last_name, last_sign_in_at FROM users
       WHERE organization_id = ${session.organizationId}
       ORDER BY last_sign_in_at DESC`,
    getConnections(session.organizationId),
    getDirectoryUsers(session.organizationId),
  ]);
```

## Deploy the WorkOS Sync Engine as a Neon Function

The [Sync Engine](https://workos.com/docs/events/data-syncing/database/neon) copies WorkOS data into a `workos` schema in your database. It keeps that schema current from the WorkOS Events API, and the tables this app reads hold organization domains, SSO connections, directories, directory users, and SSO sign-in events. It doesn't mirror SSO profiles, which is why the app saves users itself.

`functions/workossync` is the [Mirror WorkOS data into Postgres](https://neon.com/functions/templates/workos-sync) template, created with `neon functions new workos-sync --slug workossync`. `neon.ts` declares the function and four schedule triggers that call its routes:

- `/tick` every minute, which polls the WorkOS Events API
- `/backfill` every 5 minutes, which loads existing WorkOS data until the first load is complete
- `/reconcile` every hour, which compares the mirror with the WorkOS API and repairs differences
- `/reconcile/fresh` every week, which starts a new reconcile pass

Add the function's two remaining variables to `.env.local`. You can leave the webhook secret as a placeholder until you add a [WorkOS webhook](https://github.com/workos/sync-engine/blob/main/docs/integrations/neon.md#schedule-and-deploy) that makes the function poll right away:

```env filename=".env.local"
WORKOS_WEBHOOK_SECRET=placeholder
WORKOS_SYNC_STATUS_TOKEN=<output of openssl rand -hex 32>
```

Deploy the function to your branch:

```bash
neon deploy --env .env.local
```

The first backfill runs within 5 minutes and creates the `workos` schema. After that, the function polls WorkOS every minute, which keeps the branch's compute from suspending. To check the mirror, send the status token to the function's `/status` route. Replace `<function-host>` with the host of the function URL that `neon deploy` prints:

```bash shouldWrap
curl -H "Authorization: Bearer <WORKOS_SYNC_STATUS_TOKEN>" https://<function-host>/status
```

### Find organizations by email domain with SQL

Until the `workos` schema exists, the app skips the mirror. With the mirror in place, the app finds organizations with SQL and only calls the WorkOS API for domains the mirror doesn't have:

```ts filename="lib/mirror.ts"
// Finds the WorkOS organization that has verified this email domain.
export async function findOrganizationByDomain(domain: string) {
  const rows = await fromMirror(
    sql`
      SELECT organization_id FROM workos.organization_domains_live
       WHERE domain = ${domain} AND state = 'verified'
       LIMIT 1`,
    [],
  );
  if (rows[0]) return rows[0].organization_id as string;

  // No mirror yet, or the domain isn't mirrored: ask the WorkOS API.
  const { data } = await workos.organizations.listOrganizations({
    domains: [domain],
  });
  return data[0]?.id ?? null;
}
```

### Sign out users removed from the directory

The mirror also lets the app stop people their company has removed. WorkOS environments created after October 19, 2023 [delete directory users that become inactive](https://workos.com/docs/directory-sync/handle-inactive-users), so a deactivated user arrives as a `dsync.user.deleted` event. The Sync Engine keeps the deleted row in `workos.directory_users` with `_deleted_at` set and removes it from `workos.directory_users_live`, so the check reads both:

```ts filename="lib/mirror.ts"
// True when the organization's directory lists this person but no longer as active.
export async function isDeprovisioned(organizationId: string, email: string) {
  const rows = await fromMirror(
    sql`
      SELECT EXISTS (
               SELECT 1 FROM workos.directory_users
                WHERE organization_id = ${organizationId} AND lower(email) = ${email}
             )
         AND NOT EXISTS (
               SELECT 1 FROM workos.directory_users_live
                WHERE organization_id = ${organizationId} AND lower(email) = ${email}
                  AND state = 'active'
             ) AS deprovisioned`,
    [{ deprovisioned: false }],
  );
  return rows[0].deprovisioned === true;
}
```

The callback runs this check before it saves the user. `getSession()` also runs it on every request and deletes the user's sessions, so a removed user is signed out on their next request after the mirror updates. The app doesn't block a person who isn't in the directory, such as a guest with another email domain.

Leave the `workos` schema out of the [Data API](/docs/data-api/overview) if you enable it on this branch. The mirror holds raw event payloads and deleted rows.

## Run the application

Start the development server:

```bash
npm run dev
```

Open `http://localhost:3000` and enter any `example.com` email address. WorkOS shows the Test Identity Provider with the email filled in. Add a first and last name and click **Continue**. The app shows the Test Organization and you as its first member. Check the rows in Postgres:

```bash shouldWrap
neon psql -- -c "SELECT o.name, u.email, u.last_sign_in_at FROM users u JOIN organizations o ON o.id = u.organization_id"
```

Test Identity Provider connections don't appear in the WorkOS connection list, so the Sync Engine doesn't keep them in `workos.connections_live`, and the app lists no connections for the Test Organization. Connections to a real identity provider appear in the mirror.

<details>
<summary>Test sign-in from the identity provider</summary>

To try sign-in from the identity provider, open **Test SSO** in the WorkOS Dashboard and choose **Identity provider-initiated**.

</details>

<details>
<summary>Add a customer organization</summary>

For each customer, create an organization in the WorkOS Dashboard with the customer's email domain, and [verify the domain](https://workos.com/docs/authkit/domain-verification). Then open the organization and click **Invite contact** to send their IT admin an [Admin Portal](https://workos.com/docs/admin-portal) link, where they connect their identity provider and, if you use it, their directory. When the connection becomes active, people with that email domain can sign in.

</details>

<NeedHelp/>
