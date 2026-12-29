---
title: Authenticate Lakebase Postgres application users with WorkOS AuthKit
subtitle: Sign users in with WorkOS AuthKit and query Lakebase Postgres through the Neon Data API, with row-level security scoped to each user and organization
summary: >-
  WorkOS AuthKit integration with Lakebase Postgres passes AuthKit access tokens
  to the Neon Data API, which checks them against the WorkOS JWKS URL and runs
  each query as the signed-in user. A JWT template adds a pg_role claim for the
  Postgres role, so AuthKit's role and roles claims keep the organization role.
  Row-level security policies read the token's org_id, sub, roles, and
  client_id claims to scope rows to each organization. Choose this guide when
  WorkOS is your identity provider for a B2B app and you want Postgres to
  enforce per-organization access without your own API server. The guide sets
  up an example Next.js app with the WorkOS API and the Neon CLI, and explains
  the JWT template, the RLS policies, and the code that sends the access token
  to the Data API.
enableTableOfContents: true
updatedOn: '2026-12-29T11:26:29.276Z'
---

This guide walks you through scoping data to each user and organization with [WorkOS AuthKit](https://workos.com/docs/authkit) and the [Neon Data API](/docs/data-api/overview). AuthKit signs users in to an [organization](https://workos.com/docs/authkit/users-organizations) and issues an access token with the user's ID, the organization's ID, and the user's organization roles. The Data API accepts that token over HTTP, checks it against WorkOS, and runs each query as the signed-in user, so [row-level security](/docs/guides/row-level-security) (RLS) policies in Lakebase Postgres decide which rows each user can read and change.

## Prerequisites

- Node.js 20.9 or later
- A [WorkOS](https://workos.com) account
- A [Neon](https://console.neon.tech/signup) account, the [Neon CLI](/docs/cli/install) 9.19.3 or later, and `psql` 10 or later

## Understand the authentication flow

1. AuthKit signs the user in to an organization and issues an [access token](https://workos.com/docs/authkit/sessions#access-token) with `sub`, `org_id`, `role`, `roles`, and `client_id` claims. A [JWT template](https://workos.com/docs/authkit/jwt-templates) adds `"pg_role": "authenticated"`.
2. The app sends the access token to the Data API in the `Authorization` header.
3. The Data API checks the token against the WorkOS JWKS URL, switches to the Postgres role named in `pg_role`, and runs the query with RLS.

The Data API picks the Postgres role for each request from one claim in the token, set by its [JWT role claim key](/docs/data-api/manage#jwt-role-claim-key). That key defaults to `$.role`, but AuthKit already uses `role` for the user's organization role, such as `admin` or `member`, and no Postgres role has those names. Putting the Postgres role in its own `pg_role` claim leaves AuthKit's `role` and `roles` claims as they are.

## Clone the Next.js application

The [example app](https://github.com/rishi-raj-jain/authkit-neon-example) already has sign-in, organizations, and notes, so clone it and install its dependencies:

```bash shouldWrap
git clone https://github.com/rishi-raj-jain/authkit-neon-example
cd authkit-neon-example
npm install
```

It installs the following important dependencies:

- `@workos-inc/authkit-nextjs` ([AuthKit for Next.js](https://workos.com/docs/authkit/nextjs)) to sign users in and reads the session in Server Components and Server Actions
- `@neon/postgrest-js` to send queries to the Data API with the signed-in user's access token

Then, copy the environment variable file:

```bash
cp .env.example .env.local
```

## Configure the WorkOS environment

Later commands in this guide read your WorkOS client ID and API key from the shell. Copy both from **API Keys** in the [WorkOS Dashboard](https://dashboard.workos.com) and export them:

```bash
export WORKOS_CLIENT_ID=client_...
export WORKOS_API_KEY=sk_test_...
```

The app reads the same values from `.env.local`. Add them there, along with a cookie password and the redirect URI:

```env filename=".env.local"
WORKOS_CLIENT_ID=client_...
WORKOS_API_KEY=sk_test_...
WORKOS_COOKIE_PASSWORD=<at least 32 characters>
NEXT_PUBLIC_WORKOS_REDIRECT_URI=http://localhost:3000/callback
```

Generate the cookie password with `openssl rand -base64 32`. AuthKit uses it to encrypt the [session](https://workos.com/docs/authkit/sessions) cookie, and it needs at least 32 characters.

### Add the redirect and sign-out URIs

In the WorkOS Dashboard, open your application under **Applications** and go to the **Redirects** tab. Add `http://localhost:3000/callback` as a [redirect URI](https://workos.com/docs/authkit/nextjs#configure-a-redirect-uri) and `http://localhost:3000` as a [sign-out URI](https://workos.com/docs/authkit/sessions#sign-out-uris).

![The Redirects tab of a WorkOS application, with the Redirect URIs and Sign-out URIs rows](https://cdn.neonapi.io/public/guides/auth-workos-redirects.png)

### Add pg_role to the JWT template

Go to **Authentication** > **Features**, click **Manage** on the **JWT template** card, and add the `pg_role` claim:

```json filename="workos/jwt-template.json"
{
  "pg_role": "authenticated"
}
```

A WorkOS environment has one JWT template. If your environment already has one, add the `pg_role` claim to it.

### Create the admin role

WorkOS [seeds every environment with a `member` role](https://workos.com/docs/rbac/configuration), and the app lets organization admins delete any note. Check that the environment has an `admin` role with the [Get a role](https://workos.com/docs/reference/roles/role/get) endpoint:

```bash
curl -s -o /dev/null -w "%{http_code}\n" \
  https://api.workos.com/authorization/roles/admin \
  -H "Authorization: Bearer $WORKOS_API_KEY"
```

If the command prints `404`, the role is missing. Create it with the [Create a role](https://workos.com/docs/reference/roles/role/create) endpoint:

```bash
curl https://api.workos.com/authorization/roles \
  -H "Authorization: Bearer $WORKOS_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"slug": "admin", "name": "Admin"}'
```

## Link the project with the Neon CLI

Create a project on Neon and link the directory to it. If you haven't authenticated the Neon CLI yet, run `neon login` first:

```bash shouldWrap
neon link --project-name authkit-neon --region-id aws-us-east-2
```

If you belong to more than one Neon organization, add `--org-id <org-id>`.

## Enable the Data API with WorkOS

Enable the Data API with WorkOS as the authentication provider:

```bash shouldWrap
neon data-api create \
  --database neondb \
  --auth-provider external \
  --provider-name WorkOS \
  --jwks-url https://api.workos.com/sso/jwks/$WORKOS_CLIENT_ID \
  --jwt-role-claim-key '$.pg_role' \
  --add-default-grants
```

- `--jwks-url` is the URL the Data API uses to check the signature of each AuthKit access token.
- `--jwt-role-claim-key` tells the Data API to read the Postgres role from `pg_role`. The key is a JSON path, so it must start with `$`.
- `--add-default-grants` gives the `authenticated` Postgres role `SELECT`, `INSERT`, `UPDATE`, and `DELETE` on every table in the `public` schema, including the tables that exist now and the ones the project owner creates later.

<Admonition type="warning" title="Turn on RLS before you grant access">
A signed-in user can read and change every row of a table that doesn't have RLS turned on. If the `public` schema already has tables, enable RLS on them before you run the command, or leave `--add-default-grants` out and grant access table by table, as `sql/schema.sql` does.
</Admonition>

Write the Data API URL to `.env.local`:

```bash
neon env pull
```

## Set up the database schema

`sql/schema.sql` creates the `notes` table and its policies. The `org_id` and `user_id` columns default to the token's `org_id` and `sub` claims, so the app never sends these values:

```sql filename="sql/schema.sql"
CREATE TABLE public.notes (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  org_id text NOT NULL DEFAULT (auth.session()->>'org_id'),
  user_id text NOT NULL DEFAULT (auth.user_id()),
  body text NOT NULL CHECK (length(body) BETWEEN 1 AND 500),
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.notes ENABLE ROW LEVEL SECURITY;
```

`auth.session()` returns all claims of the token, and `auth.user_id()` returns `sub`. Each policy compares rows to these claims. The read policy lets members read the notes of the organization they signed in to:

```sql filename="sql/schema.sql"
CREATE POLICY "members read their organization's notes" ON public.notes
  FOR SELECT TO authenticated
  USING (
    (SELECT auth.session()->>'client_id') = :'workos_client_id'
    AND org_id = (SELECT auth.session()->>'org_id')
  );
```

Every policy checks the `client_id` claim. The JWT template adds `pg_role` to every access token the WorkOS environment issues, including tokens for [WorkOS Connect](https://workos.com/docs/authkit/connect) applications and MCP clients, so a valid signature alone doesn't mean the token was issued to your app. Checking `client_id` prevents tokens issued to other applications from accessing your rows.

The delete policy also lets organization admins delete any note. `roles` lists every organization role of the user, so the check also works for a user with more than one role:

```sql filename="sql/schema.sql"
CREATE POLICY "authors and organization admins delete notes" ON public.notes
  FOR DELETE TO authenticated
  USING (
    (SELECT auth.session()->>'client_id') = :'workos_client_id'
    AND org_id = (SELECT auth.session()->>'org_id')
    AND (
      user_id = (SELECT auth.user_id())
      OR (SELECT auth.session()->'roles') ? 'admin'
    )
  );
```

The script runs in one transaction. With default grants, `authenticated` can access a new table as soon as it exists, and the transaction keeps the table inaccessible until RLS and its policies are in place. The script's `GRANT` statements let the app access the table when the Data API was enabled without `--add-default-grants`. With default grants, they change nothing.

Run the script with your WorkOS client ID:

```bash shouldWrap
neon psql -- -v workos_client_id=$WORKOS_CLIENT_ID -f sql/schema.sql
```

## Send the access token to the Data API

The app never connects to Postgres directly. Every read and write goes through the Data API with the signed-in user's access token.

`lib/neon.ts` creates a Data API client that sends that token in the `Authorization` header of each request:

```ts filename="lib/neon.ts"
import { NeonPostgrestClient, fetchWithToken } from '@neon/postgrest-js';

// A Data API client that sends the signed-in user's AuthKit access token.
// Neon checks the token against the WorkOS JWKS URL, switches to the Postgres
// role in the token's pg_role claim (the Data API's JWT role claim key), and
// applies row-level security as that user.
export function dataApi(accessToken: string) {
  return new NeonPostgrestClient({
    dataApiUrl: process.env.NEON_DATA_API_URL!,
    options: { global: { fetch: fetchWithToken(async () => accessToken) } },
  });
}
```

The page gets the access token from `withAuth()` and reads the notes as the signed-in user, so the Data API returns only the rows of the user's organization:

```tsx filename="app/page.tsx"
async function NotesPage() {
  const { user, accessToken, organizationId, role, roles } = await withAuth();
  // ...
  // The JWT template only adds pg_role, so role and roles still hold the
  // organization role. roles lists every role when a user has more than one.
  const isAdmin = roles?.includes('admin') ?? false;
  const { data: notes, error } = organizationId
    ? await dataApi(accessToken)
        .from('notes')
        .select('id, body, user_id, created_at')
        .order('created_at', { ascending: false })
        .returns<Note[]>()
    : { data: [] as Note[], error: null };
```

`withAuth()` reads the session cookie, so call it inside a Server Component, Server Action, or Route Handler. At the top level of a module, `next build` fails with `` `headers` was called outside a request scope ``. The page wraps this component in `<Suspense>`, so it builds with [Cache Components](https://nextjs.org/docs/app/getting-started/cache-components), which new `create-next-app` projects turn on.

The Server Actions in `app/actions.ts` follow the same pattern. `addNote` sends only the note's text, and the insert policy rejects a row that doesn't match the token:

```ts filename="app/actions.ts"
export async function addNote(formData: FormData) {
  const { accessToken } = await withAuth({ ensureSignedIn: true });
  const body = String(formData.get('body') ?? '').trim();
  if (!body) return;
  const { error } = await dataApi(accessToken).from('notes').insert({ body });
  if (error) throw new Error(error.message);
  revalidatePath('/');
}
```

`deleteNote` sends the delete the same way, and RLS decides whether it removes a row. The page shows the Delete button for the user's own notes and, for admins, every note, and RLS enforces the same rule in Postgres.

## Run the application

Start the development server:

```bash
npm run dev
```

Open `http://localhost:3000`, click **Sign in**, and sign up. Your new account doesn't belong to an organization yet, so the page asks you to join one. Every policy matches rows on the token's `org_id` claim, and a token without one can't read or write notes.

### Add a user to an organization

Create an organization with the [Organizations API](https://workos.com/docs/reference/organization/create):

```bash
curl -s https://api.workos.com/organizations \
  -H "Authorization: Bearer $WORKOS_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"name": "Acme"}' | jq -r .id
```

Find your user ID with [List users](https://workos.com/docs/reference/authkit/user/list), then [add yourself to the organization](https://workos.com/docs/reference/authkit/organization-membership/create) as an admin. Replace the email address and `org_...` with your own values:

```bash shouldWrap
curl -s "https://api.workos.com/user_management/users?email=you@example.com" \
  -H "Authorization: Bearer $WORKOS_API_KEY" | jq -r '.data[0].id'
```

```bash shouldWrap
curl https://api.workos.com/user_management/organization_memberships \
  -H "Authorization: Bearer $WORKOS_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"user_id": "user_...", "organization_id": "org_...", "role_slug": "admin"}'
```

Sign out and sign in again so AuthKit issues a token with the organization's `org_id`. The page now shows the note form. Add a note, then add a second user to the same organization as a `member`. That user can read your note but can't delete it. To move a signed-in user to another organization without signing out, see [Switching Organizations](https://workos.com/docs/authkit/sessions#switching-organizations).

<NeedHelp/>
