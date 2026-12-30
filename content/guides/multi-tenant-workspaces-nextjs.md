---
title: 'Build a multi-tenant SaaS workspace app with Managed Better Auth organizations'
subtitle: 'Create a workspace during onboarding, invite teammates, assign roles, and scope projects to the active workspace with Managed Better Auth organizations and Next.js.'
author: dhanush-reddy
enableTableOfContents: true
createdAt: '2026-12-27T00:00:00.000Z'
updatedOn: '2026-12-28T10:46:41.349Z'
---

A multi-tenant SaaS app needs more than a user table. Each customer needs a workspace, users can belong to several workspaces, teammates join through invitations, and roles decide who can manage members and settings. The [Organization plugin](/docs/auth/guides/plugins/organization) in [Managed Better Auth](/docs/auth/overview) provides organizations, memberships, invitations, and owner, admin, and member roles without a separate auth service.

In this guide, you'll build **Teamspace**, a Next.js project workspace app that:

- Signs users up with email and password and verifies their email with a one-time code
- Checks pending invitations before creating a default workspace during onboarding
- Lets users belong to multiple workspaces and switch the active one
- Stores projects with the active workspace's ID and deletes them when the workspace is deleted
- Lists members, changes roles, invites teammates, and accepts, declines, or cancels invitations
- Enforces workspace membership on the server and uses the Organization plugin's RBAC checks in the UI

<Admonition type="note" title="Beta feature">
The Organization plugin is in beta. Creating organizations, switching the active organization, invitations, member roles, and the `o` JWT claim are supported. Teams, organization hooks, and custom roles are not enabled. See [Limitations](/docs/auth/guides/plugins/organization#limitations).
</Admonition>

## How it works

- **Managed Better Auth** stores users, sessions, organizations, members, and invitations in the `neon_auth` schema. The Organization plugin adds `neon_auth.organization`, `neon_auth.member`, and `neon_auth.invitation`.
- **The active workspace** is stored on the user's session as `activeOrganizationId`. Creating an organization makes it active unless you pass `keepCurrentActiveOrganization: true`. Switching workspaces calls `organization.setActive()`.
- **The JWT `o` claim** carries the active organization's ID, slug, and the user's role when you use the Data API or JWT plugin. This guide enforces tenancy in server actions and reads membership from `neon_auth.member` instead, so it works with the standard Next.js server session.
- **Invitations require a verified email address.** The app enables email verification and handles the OTP flow. It keeps `send_invitation_email` off and shows pending invitations inside the app, so you don't need an SMTP provider to follow the guide.
- **The database enforces workspace cleanup.** A foreign key from `projects.organization_id` to `neon_auth.organization(id)` with `ON DELETE CASCADE` removes a workspace's projects when an owner deletes the workspace.

## Prerequisites

Before you begin, make sure you have the following:

1. **Node.js 22 or later:** Download from [nodejs.org](https://nodejs.org/).
2. **A Neon account:** Sign up at [console.neon.tech](https://console.neon.tech/signup). Managed Better Auth is available in AWS regions only.
3. **The Neon CLI**, installed and authenticated:

   ```bash filename="Terminal"
   npm i -g neon@latest
   neon login
   ```

   See the [Neon CLI quickstart](/docs/cli/quickstart) for more details.

<Steps>

## Set up the Next.js project

Create a new Next.js App Router project and install the SDKs used by the app:

```bash filename="Terminal"
npx create-next-app@latest teamspace --yes
cd teamspace
npm install @neon/auth@latest @neondatabase/serverless drizzle-orm
npm install -D drizzle-kit dotenv tsx
```

`@neon/auth` provides the Managed Better Auth server and browser clients. `@neondatabase/serverless` and `drizzle-orm` query Postgres from server actions and pages. `drizzle-kit` generates and applies migrations.

## Create a Neon project and configure auth

Link the app directory to a new Neon project. `neon link` creates the project, writes `.neon`, and pulls the Postgres variables into `.env.local`:

```bash filename="Terminal"
neon link
```

When prompted, choose your organization, create a project named `teamspace`, pick an AWS region, and skip the `neon.ts` setup-as-code prompt if you only want the CLI commands below.

Enable Managed Better Auth, require email verification for password sign-up, and configure the Organization plugin:

```bash filename="Terminal"
neon neon-auth enable
neon neon-auth config email-password update --enabled --require-email-verification
neon neon-auth config organization update --enabled --limit 5 --creator-role owner
neon env pull --service postgres --service auth --file .env.local
printf '\nNEON_AUTH_COOKIE_SECRET=%s\n' "$(openssl rand -base64 32)" >> .env.local
```

The configuration does three things:

- **Requires email verification.** The Organization plugin requires a verified email before a user can list, accept, or reject invitations. In development, Managed Better Auth's shared email provider sends the verification OTP. Before production, configure a [custom SMTP provider](/docs/auth/production-checklist#email-provider).
- **Sets the organization limit to 5.** `--limit` is the maximum number of organizations a user can create or join, not the number of members in one organization. The default membership limit is 100.
- **Makes the creator an owner.** You can set `--creator-role admin` if organization creators should have fewer privileges.

The Organization plugin is enabled by default. Invitation emails stay off because `send_invitation_email` defaults to `false`. You can change `send_invitation_email` and the membership limit in the Console under **Settings** > **Better Auth** > **Organizations**, or through the [Neon API](/docs/auth/guides/plugins/organization#configure-the-organization-plugin).

Your `.env.local` should now contain these variables:

```env filename=".env.local"
DATABASE_URL="postgresql://neondb_owner:password@ep-example-pooler.us-east-2.aws.neon.tech/neondb?sslmode=require"
DATABASE_URL_UNPOOLED="postgresql://neondb_owner:password@ep-example.us-east-2.aws.neon.tech/neondb?sslmode=require"
NEON_AUTH_BASE_URL="https://ep-example.neonauth.us-east-2.aws.neon.tech/neondb/auth"
NEON_AUTH_COOKIE_SECRET="your-generated-cookie-secret"
```

The CLI also writes branch metadata variables such as `NEON_BRANCH`, `NEON_BRANCH_ID`, `NEON_FUNCTION_HOST_SUFFIX`, and `NEON_AUTH_JWKS_URL`. The app doesn't use them, so leave them in place.

<Admonition type="note">
Use `DATABASE_URL_UNPOOLED` for migrations and `DATABASE_URL` for app queries. `NEON_AUTH_BASE_URL` identifies your branch's Managed Better Auth endpoint. Each branch gets its own URL.
</Admonition>

## Create the schema and migrations with Drizzle

The app owns one table, `projects`. Managed Better Auth owns the `neon_auth` tables. The project table stores the workspace ID as a `uuid` so it can reference `neon_auth.organization(id)`.

### Configure Drizzle

Create `drizzle.config.ts`:

```ts filename="drizzle.config.ts" showLineNumbers
import { config } from 'dotenv';
import type { Config } from 'drizzle-kit';

config({ path: '.env.local' });

export default {
  schema: './lib/db/schema.ts',
  out: './drizzle',
  dialect: 'postgresql',
  dbCredentials: {
    url: process.env.DATABASE_URL_UNPOOLED!,
  },
} satisfies Config;
```

### Define the projects table

Create `lib/db/schema.ts`:

```ts filename="lib/db/schema.ts" showLineNumbers
import { index, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';

export const projects = pgTable(
  'projects',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id').notNull(),
    name: text('name').notNull(),
    description: text('description').notNull().default(''),
    createdBy: text('created_by').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('projects_organization_idx').on(table.organizationId)]
);
```

`organization_id` is indexed because every project query filters by it. The foreign key is added in a custom migration because the referenced table lives in the managed `neon_auth` schema.

### Create the database client

Create `lib/db/index.ts`:

```ts filename="lib/db/index.ts" showLineNumbers
import { neon } from '@neondatabase/serverless';
import { drizzle } from 'drizzle-orm/neon-http';
import * as schema from './schema';

const sql = neon(process.env.DATABASE_URL!);

export const db = drizzle(sql, { schema });
```

### Generate and apply the migrations

Generate the initial migration, then create a custom migration for the workspace foreign key:

```bash filename="Terminal"
npx drizzle-kit generate --name=init
npx drizzle-kit generate --custom --name=organization_fk
```

Open `drizzle/0001_organization_fk.sql` and replace the placeholder comment with:

```sql filename="drizzle/0001_organization_fk.sql" showLineNumbers
ALTER TABLE "projects"
  ADD CONSTRAINT "projects_organization_id_fkey"
  FOREIGN KEY ("organization_id")
  REFERENCES "neon_auth"."organization"("id")
  ON DELETE CASCADE;
```

Apply both migrations:

```bash filename="Terminal"
npx drizzle-kit migrate
```

The foreign key requires `neon_auth.organization` to exist, so Managed Better Auth must already be enabled. `ON DELETE CASCADE` means deleting a workspace also deletes its projects.

## Set up Managed Better Auth

### Create the server and browser clients

Create `lib/auth/server.ts`:

```ts filename="lib/auth/server.ts" showLineNumbers
import { createNeonAuth } from '@neon/auth/next/server';

export const auth = createNeonAuth({
  baseUrl: process.env.NEON_AUTH_BASE_URL!,
  cookies: {
    secret: process.env.NEON_AUTH_COOKIE_SECRET!,
  },
});
```

Create `lib/auth/client.ts`:

```ts filename="lib/auth/client.ts" showLineNumbers
'use client';

import { createAuthClient } from '@neon/auth/next';

export const authClient = createAuthClient();
```

Mount the auth route handler in `app/api/auth/[...path]/route.ts`:

```ts filename="app/api/auth/[...path]/route.ts" showLineNumbers
import { auth } from '@/lib/auth/server';

export const { GET, POST, PUT, PATCH, DELETE } = auth.handler();
```

### Protect app routes

Create `proxy.ts` in the project root. It redirects signed-out users to `/auth/sign-in` and leaves the landing page and Managed Better Auth's own auth views public:

```ts filename="proxy.ts" showLineNumbers
import { auth } from '@/lib/auth/server';

export default auth.middleware({
  loginUrl: '/auth/sign-in',
  publicRoutes: ['/'],
});

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
```

### Add shared auth helpers

The browser client's Organization methods can return an error result or throw. Create `lib/auth/errors.ts` and `lib/auth/run.ts` so client components handle both cases with one helper.

```ts filename="lib/auth/errors.ts" showLineNumbers
import { isAuthError } from '@neon/auth/next';

export function getAuthErrorMessage(error: unknown, fallback: string): string {
  if (isAuthError(error)) {
    return error.message || fallback;
  }

  if (error && typeof error === 'object' && 'message' in error && typeof error.message === 'string') {
    return error.message;
  }

  return fallback;
}
```

```ts filename="lib/auth/run.ts" showLineNumbers
import { getAuthErrorMessage } from '@/lib/auth/errors';

export async function runAuthAction<T>(
  action: () => Promise<{ data: T; error: { message?: string } | null }>
): Promise<{ data: T | null; error: string | null }> {
  try {
    const { data, error } = await action();

    if (error) {
      return { data: null, error: error.message || 'The request failed.' };
    }

    return { data, error: null };
  } catch (error) {
    return { data: null, error: getAuthErrorMessage(error, 'The request failed.') };
  }
}
```

Create `lib/auth/membership.ts`. Server pages and actions use `requireSession()` and `requireActiveMembership()` to read the fresh session, get the active workspace ID, and verify the user belongs to that workspace.

```ts filename="lib/auth/membership.ts" showLineNumbers
import { sql } from 'drizzle-orm';
import { db } from '@/lib/db';
import { auth } from '@/lib/auth/server';

export async function requireSession() {
  const { data: session } = await auth.getSession({
    query: { disableCookieCache: 'true' },
  });

  if (!session?.user) {
    throw new Error('You must be signed in.');
  }

  return session;
}

export async function getMembershipRole(userId: string, organizationId: string) {
  const result = await db.execute(sql`
    select role
    from neon_auth.member
    where "userId" = ${userId}
      and "organizationId" = ${organizationId}
    limit 1
  `);

  const row = result.rows[0] as { role?: string } | undefined;
  return row?.role ?? null;
}

export async function requireActiveMembership() {
  const session = await requireSession();
  const organizationId = session.session.activeOrganizationId;

  if (!organizationId) {
    throw new Error('Select a workspace first.');
  }

  const role = await getMembershipRole(session.user.id, organizationId);

  if (!role) {
    throw new Error('You are not a member of the active workspace.');
  }

  return { session, organizationId, role };
}
```

`disableCookieCache: 'true'` matters here. Managed Better Auth caches session data in a signed cookie for 300 seconds. After a user verifies their email, switches workspaces, or leaves a workspace, a cached session can still carry the old `emailVerified` value or `activeOrganizationId`. Reading the session from upstream keeps authorization decisions tied to the current session.

### Add sign-up, sign-in, and email verification

Create the sign-up server action in `app/auth/sign-up/actions.ts`:

```ts filename="app/auth/sign-up/actions.ts" showLineNumbers
'use server';

import { redirect } from 'next/navigation';
import { auth } from '@/lib/auth/server';

export async function signUpWithEmail(
  _prevState: { error: string } | null,
  formData: FormData
) {
  const email = String(formData.get('email') ?? '').trim();
  const name = String(formData.get('name') ?? '').trim();
  const password = String(formData.get('password') ?? '');

  if (!email || !name || !password) {
    return { error: 'Name, email, and password are required.' };
  }

  const { data, error } = await auth.signUp.email({ email, name, password });

  if (error) {
    return { error: error.message || 'Failed to create account.' };
  }

  if (data?.user && !data.user.emailVerified) {
    redirect(`/auth/verify-email?email=${encodeURIComponent(email)}`);
  }

  redirect('/onboarding');
}
```

Create the sign-in server action in `app/auth/sign-in/actions.ts`:

```ts filename="app/auth/sign-in/actions.ts" showLineNumbers
'use server';

import { redirect } from 'next/navigation';
import { auth } from '@/lib/auth/server';

export async function signInWithEmail(
  _prevState: { error: string } | null,
  formData: FormData
) {
  const email = String(formData.get('email') ?? '').trim();
  const password = String(formData.get('password') ?? '');

  if (!email || !password) {
    return { error: 'Email and password are required.' };
  }

  const { error } = await auth.signIn.email({ email, password });

  if (error) {
    if (
      error.code === 'email_verification_required' ||
      error.message?.toLowerCase().includes('verification')
    ) {
      redirect(`/auth/verify-email?email=${encodeURIComponent(email)}`);
    }

    return { error: error.message || 'Failed to sign in.' };
  }

  redirect('/onboarding');
}
```

Create `components/auth-form.tsx` for both forms:

```tsx filename="components/auth-form.tsx" showLineNumbers
'use client';

import Link from 'next/link';
import { useActionState } from 'react';
import { signInWithEmail } from '@/app/auth/sign-in/actions';
import { signUpWithEmail } from '@/app/auth/sign-up/actions';

const inputClass =
  'mt-1.5 block w-full rounded-lg border border-zinc-300 bg-white px-3.5 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20';

export function AuthForm({ mode }: { mode: 'sign-in' | 'sign-up' }) {
  const isSignUp = mode === 'sign-up';
  const [state, formAction, pending] = useActionState(
    isSignUp ? signUpWithEmail : signInWithEmail,
    null
  );

  return (
    <main className="flex min-h-screen items-center justify-center bg-zinc-50 px-4 py-12">
      <div className="w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-8 shadow-sm">
        <div className="mb-6 flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/15 text-sm font-bold text-emerald-600">
            T
          </span>
          <span className="text-base font-semibold tracking-tight">Teamspace</span>
        </div>

        <h1 className="text-2xl font-semibold tracking-tight">
          {isSignUp ? 'Create your account' : 'Sign in to Teamspace'}
        </h1>
        <p className="mt-1 text-sm text-zinc-600">
          {isSignUp
            ? 'Start with a workspace for your projects and teammates.'
            : 'Use the email and password you signed up with.'}
        </p>

        <form action={formAction} className="mt-6 space-y-4">
          {isSignUp && (
            <div>
              <label htmlFor="name" className="block text-sm font-medium text-zinc-700">
                Name
              </label>
              <input
                id="name"
                name="name"
                type="text"
                required
                placeholder="Alex Rivera"
                className={inputClass}
              />
            </div>
          )}

          <div>
            <label htmlFor="email" className="block text-sm font-medium text-zinc-700">
              Email
            </label>
            <input
              id="email"
              name="email"
              type="email"
              required
              placeholder="alex@example.com"
              className={inputClass}
            />
          </div>

          <div>
            <label htmlFor="password" className="block text-sm font-medium text-zinc-700">
              Password
            </label>
            <input
              id="password"
              name="password"
              type="password"
              required
              minLength={8}
              placeholder="At least 8 characters"
              className={inputClass}
            />
          </div>

          {state?.error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
              {state.error}
            </div>
          )}

          <button
            type="submit"
            disabled={pending}
            className="w-full rounded-lg bg-zinc-900 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {pending ? 'Please wait...' : isSignUp ? 'Create account' : 'Sign in'}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-zinc-600">
          {isSignUp ? (
            <>
              Already have an account?{' '}
              <Link href="/auth/sign-in" className="font-medium text-emerald-700 hover:underline">
                Sign in
              </Link>
            </>
          ) : (
            <>
              New to Teamspace?{' '}
              <Link href="/auth/sign-up" className="font-medium text-emerald-700 hover:underline">
                Create an account
              </Link>
            </>
          )}
        </p>

        {!isSignUp && (
          <p className="mt-2 text-center text-sm">
            <Link href="/auth/verify-email" className="text-zinc-500 hover:underline">
              Need to verify your email?
            </Link>
          </p>
        )}
      </div>
    </main>
  );
}
```

Create the two page wrappers:

```tsx filename="app/auth/sign-up/page.tsx" showLineNumbers
import { AuthForm } from '@/components/auth-form';

export default function SignUpPage() {
  return <AuthForm mode="sign-up" />;
}
```

```tsx filename="app/auth/sign-in/page.tsx" showLineNumbers
import { AuthForm } from '@/components/auth-form';

export default function SignInPage() {
  return <AuthForm mode="sign-in" />;
}
```

Add a small landing page in `app/page.tsx` that links to the auth pages:

```tsx filename="app/page.tsx" showLineNumbers
import Link from 'next/link';

export default function Home() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-zinc-50 px-4 py-12">
      <div className="w-full max-w-xl rounded-2xl border border-zinc-200 bg-white p-10 shadow-sm">
        <h1 className="text-3xl font-semibold tracking-tight">
          Teamspace: multi-tenant workspaces on Neon
        </h1>
        <p className="mt-3 text-base leading-7 text-zinc-600">
          Create workspaces, invite teammates, assign roles, and keep every project scoped to the
          active workspace.
        </p>
        <div className="mt-7 flex gap-3">
          <Link
            href="/auth/sign-up"
            className="rounded-lg bg-zinc-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-zinc-800"
          >
            Create an account
          </Link>
          <Link
            href="/auth/sign-in"
            className="rounded-lg border border-zinc-300 bg-white px-4 py-2.5 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
          >
            Sign in
          </Link>
        </div>
      </div>
    </main>
  );
}
```

Now add the verification flow. Create `components/verify-email-form.tsx`:

```tsx filename="components/verify-email-form.tsx" showLineNumbers
'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { authClient } from '@/lib/auth/client';
import { runAuthAction } from '@/lib/auth/run';

const inputClass =
  'mt-1.5 block w-full rounded-lg border border-zinc-300 bg-white px-3.5 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20';

export function VerifyEmailForm({ initialEmail }: { initialEmail: string }) {
  const router = useRouter();
  const [email, setEmail] = useState(initialEmail);
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function verifyEmail(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);
    setNotice(null);

    const verified = await runAuthAction(() =>
      authClient.emailOtp.verifyEmail({ email, otp: code })
    );

    setPending(false);

    if (verified.error) {
      setError(verified.error);
      return;
    }

    router.push('/onboarding');
    router.refresh();
  }

  async function resendCode() {
    setPending(true);
    setError(null);
    setNotice(null);

    const sent = await runAuthAction(() =>
      authClient.emailOtp.sendVerificationOtp({
        email,
        type: 'email-verification',
      })
    );

    setPending(false);

    if (sent.error) {
      setError(sent.error);
      return;
    }

    setNotice('A new verification code was sent. It expires in 5 minutes.');
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-zinc-50 px-4 py-12">
      <div className="w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-8 shadow-sm">
        <div className="mb-6 flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/15 text-sm font-bold text-emerald-600">
            T
          </span>
          <span className="text-base font-semibold tracking-tight">Teamspace</span>
        </div>

        <h1 className="text-2xl font-semibold tracking-tight">Verify your email</h1>
        <p className="mt-1 text-sm text-zinc-600">
          Enter the 6-digit code sent to {email || 'your email address'}. Invitations require a
          verified email address.
        </p>

        <form onSubmit={verifyEmail} className="mt-6 space-y-4">
          {!initialEmail && (
            <div>
              <label htmlFor="verify-email" className="block text-sm font-medium text-zinc-700">
                Email
              </label>
              <input
                id="verify-email"
                name="email"
                type="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@example.com"
                className={inputClass}
              />
            </div>
          )}

          <div>
            <label htmlFor="code" className="block text-sm font-medium text-zinc-700">
              Verification code
            </label>
            <input
              id="code"
              name="code"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              required
              value={code}
              onChange={(event) => setCode(event.target.value)}
              placeholder="123456"
              className={inputClass}
            />
          </div>

          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
              {error}
            </div>
          )}
          {notice && (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-800">
              {notice}
            </div>
          )}

          <button
            type="submit"
            disabled={pending}
            className="w-full rounded-lg bg-zinc-900 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {pending ? 'Verifying...' : 'Verify email'}
          </button>
        </form>

        <div className="mt-4 flex items-center justify-between text-sm">
          <button
            type="button"
            disabled={pending || !email}
            onClick={resendCode}
            className="font-medium text-emerald-700 hover:underline disabled:opacity-50"
          >
            Resend code
          </button>
          <Link href="/auth/sign-in" className="text-zinc-600 hover:underline">
            Back to sign in
          </Link>
        </div>
      </div>
    </main>
  );
}
```

Create `app/auth/verify-email/page.tsx`. The content that reads `searchParams` sits inside `Suspense`, because the project uses Next.js Cache Components:

```tsx filename="app/auth/verify-email/page.tsx" showLineNumbers
import { Suspense } from 'react';
import { VerifyEmailForm } from '@/components/verify-email-form';

export default function VerifyEmailPage({
  searchParams,
}: {
  searchParams: Promise<{ email?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center text-sm text-zinc-500">
          Loading...
        </main>
      }
    >
      <VerifyEmailContent searchParams={searchParams} />
    </Suspense>
  );
}

async function VerifyEmailContent({
  searchParams,
}: {
  searchParams: Promise<{ email?: string }>;
}) {
  const { email } = await searchParams;
  return <VerifyEmailForm initialEmail={email ?? ''} />;
}
```

## Provision a workspace during onboarding

After sign-up or sign-in, the app sends users to `/onboarding`. The onboarding page reads the user's organizations and pending invitations on the server. Pending invitations take priority: if someone invited a new user to an existing workspace, the app shows the invitation instead of creating a personal workspace first. If the user belongs to no workspaces and has no pending invitations, the page shows a prefilled workspace form. The slug includes a short user ID suffix so two users with the same name don't collide.

Create `app/onboarding/page.tsx`:

```tsx filename="app/onboarding/page.tsx" showLineNumbers
import { redirect } from 'next/navigation';
import { Suspense } from 'react';
import { OnboardingClient } from '@/components/onboarding-client';
import { auth } from '@/lib/auth/server';

export default function OnboardingPage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center text-sm text-zinc-500">
          Loading your workspaces...
        </main>
      }
    >
      <OnboardingContent />
    </Suspense>
  );
}

async function OnboardingContent() {
  const { data: session } = await auth.getSession({
    query: { disableCookieCache: 'true' },
  });

  if (!session?.user) {
    redirect('/auth/sign-in');
  }

  if (!session.user.emailVerified) {
    redirect(`/auth/verify-email?email=${encodeURIComponent(session.user.email)}`);
  }

  const { data: organizations } = await auth.organization.list();
  const { data: invitations } = await auth.organization.listUserInvitations();

  const orgs = organizations ?? [];
  const pendingInvitations = (invitations ?? []).filter(
    (invitation) => invitation.status === 'pending'
  );

  if (orgs.length > 0 && pendingInvitations.length === 0) {
    redirect('/dashboard');
  }

  return (
    <OnboardingClient
      user={{ id: session.user.id, name: session.user.name, email: session.user.email }}
      organizations={orgs.map((org) => ({ id: org.id, name: org.name, slug: org.slug }))}
      invitations={pendingInvitations.map((invitation) => ({
        id: invitation.id,
        email: invitation.email,
        role: invitation.role,
        organizationId: invitation.organizationId,
        organizationName: invitation.organizationName,
      }))}
    />
  );
}
```

Create `components/onboarding-client.tsx`:

```tsx filename="components/onboarding-client.tsx" showLineNumbers
'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { authClient } from '@/lib/auth/client';
import { runAuthAction } from '@/lib/auth/run';

type Organization = { id: string; name: string; slug: string };
type Invitation = {
  id: string;
  email: string;
  role: string;
  organizationId: string;
  organizationName: string;
};

const inputClass =
  'mt-1.5 block w-full rounded-lg border border-zinc-300 bg-white px-3.5 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20';

function slugify(value: string) {
  return (
    value
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48) || 'workspace'
  );
}

export function OnboardingClient({
  user,
  organizations,
  invitations: initialInvitations,
}: {
  user: { id: string; name: string; email: string };
  organizations: Organization[];
  invitations: Invitation[];
}) {
  const defaultName = `${user.name}'s workspace`;
  const [invitations, setInvitations] = useState(initialInvitations);
  const [name, setName] = useState(defaultName);
  const [slug, setSlug] = useState(`${slugify(user.name)}-${user.id.slice(0, 6)}`);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function acceptInvitation(invitation: Invitation) {
    setPending(true);
    setError(null);

    const accepted = await runAuthAction(() =>
      authClient.organization.acceptInvitation({ invitationId: invitation.id })
    );

    if (accepted.error) {
      setError(accepted.error);
      setPending(false);
      return;
    }

    await runAuthAction(() =>
      authClient.organization.setActive({ organizationId: invitation.organizationId })
    );

    setPending(false);
    window.location.assign('/dashboard');
  }

  async function rejectInvitation(invitation: Invitation) {
    setPending(true);
    setError(null);

    const rejected = await runAuthAction(() =>
      authClient.organization.rejectInvitation({ invitationId: invitation.id })
    );

    if (rejected.error) {
      setError(rejected.error);
      setPending(false);
      return;
    }

    const remaining = invitations.filter((item) => item.id !== invitation.id);
    setInvitations(remaining);
    setPending(false);

    if (remaining.length === 0 && organizations.length > 0) {
      window.location.assign('/dashboard');
    }
  }

  async function createWorkspace(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);

    const created = await runAuthAction(() =>
      authClient.organization.create({ name, slug })
    );

    if (created.error) {
      setError(created.error);
      setPending(false);
      return;
    }

    setPending(false);
    window.location.assign('/dashboard');
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-zinc-50 px-4 py-12">
      <div className="w-full max-w-lg rounded-2xl border border-zinc-200 bg-white p-8 shadow-sm">
        <div className="mb-6 flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/15 text-sm font-bold text-emerald-600">
            T
          </span>
          <span className="text-base font-semibold tracking-tight">Teamspace</span>
        </div>

        <h1 className="text-2xl font-semibold tracking-tight">
          {invitations.length > 0 ? 'You have workspace invitations' : 'Create your first workspace'}
        </h1>
        <p className="mt-1 text-sm text-zinc-600">
          Signed in as {user.email}.{' '}
          {invitations.length > 0
            ? 'Accept an invitation to join an existing workspace, or decline it to create your own.'
            : 'This workspace holds your projects and teammates. You become its owner.'}
        </p>

        {error && (
          <div className="mt-5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
            {error}
          </div>
        )}

        {invitations.length > 0 && (
          <div className="mt-6 space-y-3">
            {invitations.map((invitation) => (
              <div
                key={invitation.id}
                className="flex items-center justify-between gap-4 rounded-xl border border-zinc-200 p-4"
              >
                <div>
                  <p className="text-sm font-medium text-zinc-900">
                    {invitation.organizationName}
                  </p>
                  <p className="mt-0.5 text-xs text-zinc-500">
                    Invitation for {invitation.email} as {invitation.role}
                  </p>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => acceptInvitation(invitation)}
                    className="rounded-lg bg-zinc-900 px-3 py-2 text-xs font-medium text-white hover:bg-zinc-800 disabled:opacity-50"
                  >
                    Accept
                  </button>
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => rejectInvitation(invitation)}
                    className="rounded-lg border border-zinc-300 px-3 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-50 disabled:opacity-50"
                  >
                    Decline
                  </button>
                </div>
              </div>
            ))}

            {organizations.length > 0 && (
              <Link
                href="/dashboard"
                className="inline-block text-sm font-medium text-emerald-700 hover:underline"
              >
                Continue to your existing workspaces
              </Link>
            )}
          </div>
        )}

        {invitations.length === 0 && (
          <form onSubmit={createWorkspace} className="mt-6 space-y-4">
            <div>
              <label htmlFor="workspace-name" className="block text-sm font-medium text-zinc-700">
                Workspace name
              </label>
              <input
                id="workspace-name"
                name="name"
                type="text"
                required
                value={name}
                onChange={(event) => setName(event.target.value)}
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="workspace-slug" className="block text-sm font-medium text-zinc-700">
                Workspace slug
              </label>
              <input
                id="workspace-slug"
                name="slug"
                type="text"
                required
                pattern="[a-z0-9]+(-[a-z0-9]+)*"
                value={slug}
                onChange={(event) => setSlug(event.target.value)}
                className={inputClass}
              />
              <p className="mt-1 text-xs text-zinc-500">
                Lowercase letters, numbers, and hyphens. Must be unique across workspaces.
              </p>
            </div>

            <button
              type="submit"
              disabled={pending}
              className="w-full rounded-lg bg-zinc-900 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {pending ? 'Creating workspace...' : 'Create workspace'}
            </button>
          </form>
        )}
      </div>
    </main>
  );
}
```

When a new user signs up with an invited email address, onboarding shows the invitation instead of creating a personal workspace first:

![Teamspace onboarding showing an invitation to join Alice Rivera's workspace as admin](/docs/guides/teamspace-invitation.png)

`organization.create()` returns the plugin's errors, including organization limit errors, and the form displays them. The page also checks for pending invitations on the server, so the same user can be invited to an existing workspace before they ever create their own.

If you want to provision workspaces without a form, call `authClient.organization.create()` automatically after the same checks. For server-side provisioning from a trusted onboarding action, the server SDK also exposes `auth.organization.create()`. A `user.created` webhook does not carry a user's session cookies, so creating an organization there requires writing to `neon_auth.organization` and `neon_auth.member` directly or calling the auth API on the user's behalf. Writing directly bypasses the plugin's validation and organization limits, so keep that path for admin or back-office flows.

## Build the workspace shell and projects

The app needs a header with a workspace switcher, a way to create additional workspaces, and a way to activate a workspace if the session has no active organization (for example after deleting the active workspace).

Create `components/workspace-header.tsx`:

```tsx filename="components/workspace-header.tsx" showLineNumbers
import Link from 'next/link';
import { signOut } from '@/app/actions/auth';
import { WorkspaceSwitcher } from '@/components/workspace-switcher';

type Organization = { id: string; name: string; slug: string };

export function WorkspaceHeader({
  organizations,
  activeOrganizationId,
  userEmail,
}: {
  organizations: Organization[];
  activeOrganizationId: string;
  userEmail: string;
}) {
  return (
    <header className="border-b border-zinc-200 bg-white">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-4 py-3">
        <div className="flex items-center gap-3">
          <Link
            href="/dashboard"
            className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/15 text-sm font-bold text-emerald-600"
          >
            T
          </Link>
          <WorkspaceSwitcher
            organizations={organizations}
            activeOrganizationId={activeOrganizationId}
          />
        </div>

        <nav className="flex items-center gap-4 text-sm text-zinc-600">
          <Link href="/dashboard" className="hover:text-zinc-900">
            Projects
          </Link>
          <Link href="/dashboard/members" className="hover:text-zinc-900">
            Members
          </Link>
          <Link href="/invitations" className="hover:text-zinc-900">
            Invitations
          </Link>
          <span className="hidden text-zinc-500 sm:inline">{userEmail}</span>
          <form action={signOut}>
            <button type="submit" className="font-medium text-zinc-900 hover:underline">
              Sign out
            </button>
          </form>
        </nav>
      </div>
    </header>
  );
}
```

Create `components/workspace-switcher.tsx`:

```tsx filename="components/workspace-switcher.tsx" showLineNumbers
'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { authClient } from '@/lib/auth/client';
import { runAuthAction } from '@/lib/auth/run';

type Organization = { id: string; name: string; slug: string };

export function WorkspaceSwitcher({
  organizations,
  activeOrganizationId,
}: {
  organizations: Organization[];
  activeOrganizationId: string;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function switchWorkspace(organizationId: string) {
    if (organizationId === activeOrganizationId) {
      return;
    }

    setPending(true);
    const result = await runAuthAction(() =>
      authClient.organization.setActive({ organizationId })
    );
    setPending(false);

    if (result.error) {
      window.alert(result.error);
      return;
    }

    router.refresh();
  }

  return (
    <select
      aria-label="Active workspace"
      value={activeOrganizationId}
      disabled={pending}
      onChange={(event) => switchWorkspace(event.target.value)}
      className="rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm font-medium text-zinc-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 disabled:opacity-50"
    >
      {organizations.map((organization) => (
        <option key={organization.id} value={organization.id}>
          {organization.name}
        </option>
      ))}
    </select>
  );
}
```

Create `components/activate-workspace.tsx`:

```tsx filename="components/activate-workspace.tsx" showLineNumbers
'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { authClient } from '@/lib/auth/client';
import { runAuthAction } from '@/lib/auth/run';

export function ActivateWorkspace({ organizationId }: { organizationId: string }) {
  const router = useRouter();

  useEffect(() => {
    let cancelled = false;

    async function activate() {
      await runAuthAction(() =>
        authClient.organization.setActive({ organizationId })
      );

      if (!cancelled) {
        router.refresh();
      }
    }

    activate();

    return () => {
      cancelled = true;
    };
  }, [organizationId, router]);

  return (
    <main className="flex min-h-screen items-center justify-center text-sm text-zinc-500">
      Opening your workspace...
    </main>
  );
}
```

Create `components/create-workspace-form.tsx` for creating a second workspace without switching away from the current one:

```tsx filename="components/create-workspace-form.tsx" showLineNumbers
'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { authClient } from '@/lib/auth/client';
import { runAuthAction } from '@/lib/auth/run';

const inputClass =
  'mt-1.5 block w-full rounded-lg border border-zinc-300 bg-white px-3.5 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20';

function slugify(value: string) {
  return (
    value
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48) || 'workspace'
  );
}

export function CreateWorkspaceForm() {
  const router = useRouter();
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);

    const created = await runAuthAction(() =>
      authClient.organization.create({
        name,
        slug: slug || slugify(name),
        keepCurrentActiveOrganization: true,
      })
    );

    setPending(false);

    if (created.error) {
      setError(created.error);
      return;
    }

    setName('');
    setSlug('');
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <div>
        <label htmlFor="new-workspace-name" className="block text-sm font-medium text-zinc-700">
          Name
        </label>
        <input
          id="new-workspace-name"
          name="name"
          type="text"
          required
          value={name}
          onChange={(event) => {
            setName(event.target.value);
            if (!slug) {
              setSlug(slugify(event.target.value));
            }
          }}
          placeholder="Acme Labs"
          className={inputClass}
        />
      </div>

      <div>
        <label htmlFor="new-workspace-slug" className="block text-sm font-medium text-zinc-700">
          Slug
        </label>
        <input
          id="new-workspace-slug"
          name="slug"
          type="text"
          required
          pattern="[a-z0-9]+(-[a-z0-9]+)*"
          value={slug}
          onChange={(event) => setSlug(event.target.value)}
          placeholder="acme-labs"
          className={inputClass}
        />
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
          {error}
        </div>
      )}

      <button
        type="submit"
        disabled={pending}
        className="rounded-lg border border-zinc-300 bg-white px-3.5 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-50 disabled:opacity-50"
      >
        {pending ? 'Creating...' : 'Create another workspace'}
      </button>
    </form>
  );
}
```

### Scope project queries and mutations to the workspace

Create `app/actions/projects.ts`. Every action calls `requireActiveMembership()`, inserts or filters by the active workspace ID, and returns a typed error state for the form:

```ts filename="app/actions/projects.ts" showLineNumbers
'use server';

import { revalidatePath } from 'next/cache';
import { and, eq } from 'drizzle-orm';
import { db } from '@/lib/db';
import { projects } from '@/lib/db/schema';
import { requireActiveMembership } from '@/lib/auth/membership';

export type ProjectFormState = { error: string | null };

export async function createProject(
  _prevState: ProjectFormState,
  formData: FormData
): Promise<ProjectFormState> {
  const { session, organizationId } = await requireActiveMembership();

  const name = String(formData.get('name') ?? '').trim();
  const description = String(formData.get('description') ?? '').trim();

  if (!name) {
    return { error: 'Project name is required.' };
  }

  await db.insert(projects).values({
    organizationId,
    name,
    description,
    createdBy: session.user.id,
  });

  revalidatePath('/dashboard');
  return { error: null };
}

export async function deleteProject(formData: FormData) {
  const { organizationId } = await requireActiveMembership();
  const projectId = String(formData.get('projectId') ?? '');

  if (!projectId) {
    return;
  }

  await db
    .delete(projects)
    .where(and(eq(projects.id, projectId), eq(projects.organizationId, organizationId)));

  revalidatePath('/dashboard');
}
```

The delete action filters by both the project ID and the active workspace ID. A member of one workspace cannot delete another workspace's project by guessing its ID.

Create `components/create-project-form.tsx`:

```tsx filename="components/create-project-form.tsx" showLineNumbers
'use client';

import { useActionState } from 'react';
import { createProject, type ProjectFormState } from '@/app/actions/projects';

const inputClass =
  'mt-1.5 block w-full rounded-lg border border-zinc-300 bg-white px-3.5 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20';

export function CreateProjectForm() {
  const [state, formAction, pending] = useActionState<ProjectFormState, FormData>(
    createProject,
    { error: null }
  );

  return (
    <form
      action={formAction}
      className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm"
    >
      <h2 className="text-base font-semibold tracking-tight">New project</h2>
      <p className="mt-1 text-sm text-zinc-600">
        Projects are stored with the active workspace ID.
      </p>

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="project-name" className="block text-sm font-medium text-zinc-700">
            Name
          </label>
          <input
            id="project-name"
            name="name"
            type="text"
            required
            placeholder="Website redesign"
            className={inputClass}
          />
        </div>

        <div>
          <label htmlFor="project-description" className="block text-sm font-medium text-zinc-700">
            Description
          </label>
          <input
            id="project-description"
            name="description"
            type="text"
            placeholder="Optional details"
            className={inputClass}
          />
        </div>
      </div>

      {state?.error && (
        <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
          {state.error}
        </div>
      )}

      <button
        type="submit"
        disabled={pending}
        className="mt-4 rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {pending ? 'Creating...' : 'Create project'}
      </button>
    </form>
  );
}
```

Create the dashboard page in `app/dashboard/page.tsx`. It reads the session and organizations on the server, redirects users with no workspaces to onboarding, activates the first workspace when the session has no active one, and queries projects by the active workspace ID:

```tsx filename="app/dashboard/page.tsx" showLineNumbers
import { desc, eq } from 'drizzle-orm';
import { redirect } from 'next/navigation';
import { Suspense } from 'react';
import { deleteProject } from '@/app/actions/projects';
import { ActivateWorkspace } from '@/components/activate-workspace';
import { CreateProjectForm } from '@/components/create-project-form';
import { CreateWorkspaceForm } from '@/components/create-workspace-form';
import { WorkspaceHeader } from '@/components/workspace-header';
import { auth } from '@/lib/auth/server';
import { db } from '@/lib/db';
import { projects } from '@/lib/db/schema';

export default function DashboardPage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center text-sm text-zinc-500">
          Loading workspace...
        </main>
      }
    >
      <DashboardContent />
    </Suspense>
  );
}

async function DashboardContent() {
  const { data: session } = await auth.getSession({
    query: { disableCookieCache: 'true' },
  });

  if (!session?.user) {
    redirect('/auth/sign-in');
  }

  const { data: organizations } = await auth.organization.list();
  const orgs = organizations ?? [];

  if (orgs.length === 0) {
    redirect('/onboarding');
  }

  const activeOrganizationId = session.session.activeOrganizationId;

  if (!activeOrganizationId || !orgs.some((org) => org.id === activeOrganizationId)) {
    return <ActivateWorkspace organizationId={orgs[0].id} />;
  }

  const activeOrganization = orgs.find((org) => org.id === activeOrganizationId)!;

  const projectRows = await db
    .select()
    .from(projects)
    .where(eq(projects.organizationId, activeOrganizationId))
    .orderBy(desc(projects.createdAt));

  return (
    <div className="min-h-screen">
      <WorkspaceHeader
        organizations={orgs.map((org) => ({ id: org.id, name: org.name, slug: org.slug }))}
        activeOrganizationId={activeOrganizationId}
        userEmail={session.user.email}
      />

      <main className="mx-auto max-w-5xl px-4 py-8">
        <p className="text-sm font-medium text-emerald-700">Active workspace</p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight">
          {activeOrganization.name}
        </h1>
        <p className="mt-1 text-sm text-zinc-600">
          Projects below are filtered by this workspace&apos;s ID.
        </p>

        <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_280px]">
          <div className="space-y-6">
            <CreateProjectForm />

            <section>
              <h2 className="text-base font-semibold tracking-tight">Projects</h2>
              {projectRows.length === 0 ? (
                <p className="mt-3 rounded-2xl border border-dashed border-zinc-300 bg-white p-6 text-sm text-zinc-600">
                  No projects in this workspace yet. Create one above.
                </p>
              ) : (
                <ul className="mt-3 space-y-3">
                  {projectRows.map((project) => (
                    <li
                      key={project.id}
                      className="flex items-start justify-between gap-4 rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm"
                    >
                      <div>
                        <p className="text-sm font-semibold text-zinc-900">{project.name}</p>
                        {project.description && (
                          <p className="mt-1 text-sm text-zinc-600">{project.description}</p>
                        )}
                        <p className="mt-2 text-xs text-zinc-500">
                          Created {project.createdAt.toLocaleDateString()}
                        </p>
                      </div>
                      <form action={deleteProject}>
                        <input type="hidden" name="projectId" value={project.id} />
                        <button
                          type="submit"
                          className="rounded-lg border border-zinc-300 px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
                        >
                          Delete
                        </button>
                      </form>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          <aside className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
            <h2 className="text-base font-semibold tracking-tight">Add a workspace</h2>
            <p className="mt-1 text-sm text-zinc-600">
              Create another workspace without switching away from {activeOrganization.name}.
            </p>
            <div className="mt-4">
              <CreateWorkspaceForm />
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}
```

Create `app/actions/auth.ts` for the header's sign-out button:

```ts filename="app/actions/auth.ts" showLineNumbers
'use server';

import { redirect } from 'next/navigation';
import { auth } from '@/lib/auth/server';

export async function signOut() {
  await auth.signOut();
  redirect('/auth/sign-in');
}
```

The dashboard now shows the active workspace, its projects, the switcher, and the form for adding another workspace:

![Teamspace dashboard with the active workspace switcher, a project, and a form to create another workspace](/docs/guides/teamspace-dashboard.png)

## Manage members, roles, and invitations

The members page is where the Organization plugin's RBAC and invitation APIs come together. The server page reads the fresh session, finds the active workspace, and queries the user's role from `neon_auth.member`. The client component uses `checkRolePermission()` to decide which controls to show, then calls the Organization plugin methods.

Create `app/dashboard/members/page.tsx`:

```tsx filename="app/dashboard/members/page.tsx" showLineNumbers
import { redirect } from 'next/navigation';
import { Suspense } from 'react';
import { ActivateWorkspace } from '@/components/activate-workspace';
import { WorkspaceHeader } from '@/components/workspace-header';
import { WorkspaceSettings } from '@/components/workspace-settings';
import { getMembershipRole } from '@/lib/auth/membership';
import { auth } from '@/lib/auth/server';

export default function MembersPage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center text-sm text-zinc-500">
          Loading members...
        </main>
      }
    >
      <MembersContent />
    </Suspense>
  );
}

async function MembersContent() {
  const { data: session } = await auth.getSession({
    query: { disableCookieCache: 'true' },
  });

  if (!session?.user) {
    redirect('/auth/sign-in');
  }

  const { data: organizations } = await auth.organization.list();
  const orgs = organizations ?? [];

  if (orgs.length === 0) {
    redirect('/onboarding');
  }

  const activeOrganizationId = session.session.activeOrganizationId;

  if (!activeOrganizationId || !orgs.some((org) => org.id === activeOrganizationId)) {
    return <ActivateWorkspace organizationId={orgs[0].id} />;
  }

  const activeOrganization = orgs.find((org) => org.id === activeOrganizationId)!;
  const role = await getMembershipRole(session.user.id, activeOrganizationId);

  if (!role) {
    redirect('/onboarding');
  }

  return (
    <div className="min-h-screen">
      <WorkspaceHeader
        organizations={orgs.map((org) => ({ id: org.id, name: org.name, slug: org.slug }))}
        activeOrganizationId={activeOrganizationId}
        userEmail={session.user.email}
      />

      <main className="mx-auto max-w-5xl px-4 py-8">
        <p className="text-sm font-medium text-emerald-700">Workspace settings</p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight">
          Members and invitations
        </h1>
        <p className="mt-1 text-sm text-zinc-600">
          Manage {activeOrganization.name}, its members, roles, and pending invitations.
        </p>

        <div className="mt-8">
          <WorkspaceSettings
            organizationId={activeOrganizationId}
            organizationName={activeOrganization.name}
            activeRole={role as 'owner' | 'admin' | 'member'}
            currentUserId={session.user.id}
          />
        </div>
      </main>
    </div>
  );
}
```

Create `components/workspace-settings.tsx`:

```tsx filename="components/workspace-settings.tsx" showLineNumbers
'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { authClient } from '@/lib/auth/client';
import { runAuthAction } from '@/lib/auth/run';

type Member = {
  id: string;
  userId: string;
  role: string;
  user: { id: string; name: string; email: string };
};

type Invitation = {
  id: string;
  email: string;
  role: string;
  status: string;
  expiresAt: string | Date;
};

const inputClass =
  'mt-1.5 block w-full rounded-lg border border-zinc-300 bg-white px-3.5 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20';

export function WorkspaceSettings({
  organizationId,
  organizationName,
  activeRole,
  currentUserId,
}: {
  organizationId: string;
  organizationName: string;
  activeRole: 'owner' | 'admin' | 'member';
  currentUserId: string;
}) {
  const router = useRouter();
  const [members, setMembers] = useState<Member[]>([]);
  const [invitations, setInvitations] = useState<Invitation[]>([]);
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [name, setName] = useState(organizationName);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<'owner' | 'admin' | 'member'>('member');

  const canManageMembers = authClient.organization.checkRolePermission({
    permissions: { member: ['update', 'delete'] },
    role: activeRole,
  });
  const canManageInvitations = authClient.organization.checkRolePermission({
    permissions: { invitation: ['create', 'cancel'] },
    role: activeRole,
  });
  const canUpdateOrganization = authClient.organization.checkRolePermission({
    permissions: { organization: ['update'] },
    role: activeRole,
  });
  const canDeleteOrganization = authClient.organization.checkRolePermission({
    permissions: { organization: ['delete'] },
    role: activeRole,
  });

  const load = useCallback(async () => {
    setLoading(true);

    const membersResult = await runAuthAction(() =>
      authClient.organization.listMembers({
        query: { organizationId, limit: 100 },
      })
    );

    if (membersResult.error) {
      setError(membersResult.error);
    } else {
      setMembers(membersResult.data?.members ?? []);
    }

    if (canManageInvitations) {
      const invitationsResult = await runAuthAction(() =>
        authClient.organization.listInvitations({
          query: { organizationId },
        })
      );

      if (invitationsResult.error) {
        setError(invitationsResult.error);
      } else {
        setInvitations(
          (invitationsResult.data ?? []).filter((invitation) => invitation.status === 'pending')
        );
      }
    } else {
      setInvitations([]);
    }

    setLoading(false);
  }, [canManageInvitations, organizationId]);

  useEffect(() => {
    setName(organizationName);
  }, [organizationName]);

  useEffect(() => {
    setError(null);
    setNotice(null);
    load();
  }, [load]);

  async function saveOrganizationName(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);
    setNotice(null);

    const updated = await runAuthAction(() =>
      authClient.organization.update({
        data: { name },
        organizationId,
      })
    );

    setPending(false);

    if (updated.error) {
      setError(updated.error);
      return;
    }

    setNotice('Workspace name updated.');
    router.refresh();
  }

  async function inviteMember(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);
    setNotice(null);

    const invited = await runAuthAction(() =>
      authClient.organization.inviteMember({
        email: inviteEmail,
        role: inviteRole,
        organizationId,
      })
    );

    setPending(false);

    if (invited.error) {
      setError(invited.error);
      return;
    }

    setInviteEmail('');
    setNotice(`Invitation created for ${inviteEmail}. They will see it under Invitations.`);
    await load();
  }

  async function cancelInvitation(invitationId: string) {
    setPending(true);
    setError(null);
    setNotice(null);

    const canceled = await runAuthAction(() =>
      authClient.organization.cancelInvitation({ invitationId })
    );

    setPending(false);

    if (canceled.error) {
      setError(canceled.error);
      return;
    }

    setNotice('Invitation canceled.');
    await load();
  }

  async function changeRole(memberId: string, role: string) {
    setPending(true);
    setError(null);
    setNotice(null);

    const updated = await runAuthAction(() =>
      authClient.organization.updateMemberRole({
        memberId,
        role,
        organizationId,
      })
    );

    setPending(false);

    if (updated.error) {
      setError(updated.error);
      return;
    }

    setNotice('Member role updated.');
    await load();
  }

  async function removeMember(member: Member) {
    setPending(true);
    setError(null);
    setNotice(null);

    const removed = await runAuthAction(() =>
      authClient.organization.removeMember({
        memberIdOrEmail: member.id,
        organizationId,
      })
    );

    setPending(false);

    if (removed.error) {
      setError(removed.error);
      return;
    }

    setNotice(`${member.user.email} was removed from the workspace.`);
    await load();
  }

  async function leaveOrganization() {
    if (!window.confirm(`Leave ${organizationName}?`)) {
      return;
    }

    setPending(true);
    setError(null);
    setNotice(null);

    const left = await runAuthAction(() =>
      authClient.organization.leave({ organizationId })
    );

    if (left.error) {
      setError(left.error);
      setPending(false);
      return;
    }

    await runAuthAction(() =>
      authClient.organization.setActive({ organizationId: null })
    );

    setPending(false);
    window.location.assign('/onboarding');
  }

  async function deleteOrganization() {
    if (!window.confirm(`Delete ${organizationName}? This cannot be undone.`)) {
      return;
    }

    setPending(true);
    setError(null);
    setNotice(null);

    const deleted = await runAuthAction(() =>
      authClient.organization.delete({ organizationId })
    );

    if (deleted.error) {
      setError(deleted.error);
      setPending(false);
      return;
    }

    await runAuthAction(() =>
      authClient.organization.setActive({ organizationId: null })
    );

    setPending(false);
    window.location.assign('/onboarding');
  }

  return (
    <div className="space-y-6">
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
          {error}
        </div>
      )}
      {notice && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-800">
          {notice}
        </div>
      )}

      <section className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
        <h2 className="text-base font-semibold tracking-tight">Workspace</h2>
        <form onSubmit={saveOrganizationName} className="mt-4 flex flex-wrap items-end gap-3">
          <div className="min-w-[240px] flex-1">
            <label htmlFor="organization-name" className="block text-sm font-medium text-zinc-700">
              Workspace name
            </label>
            <input
              id="organization-name"
              name="name"
              type="text"
              required
              disabled={!canUpdateOrganization}
              value={name}
              onChange={(event) => setName(event.target.value)}
              className={inputClass}
            />
          </div>
          {canUpdateOrganization && (
            <button
              type="submit"
              disabled={pending}
              className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800 disabled:opacity-50"
            >
              Save name
            </button>
          )}
        </form>
      </section>

      <section className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
        <h2 className="text-base font-semibold tracking-tight">Members</h2>
        <p className="mt-1 text-sm text-zinc-600">
          Your role in this workspace is <span className="font-medium">{activeRole}</span>.
        </p>

        {loading ? (
          <p className="mt-4 text-sm text-zinc-500">Loading members...</p>
        ) : (
          <ul className="mt-4 divide-y divide-zinc-200">
            {members.map((member) => (
              <li key={member.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div>
                  <p className="text-sm font-medium text-zinc-900">
                    {member.user.name}
                    {member.userId === currentUserId && (
                      <span className="ml-2 text-xs font-normal text-zinc-500">you</span>
                    )}
                  </p>
                  <p className="text-xs text-zinc-500">{member.user.email}</p>
                </div>

                <div className="flex items-center gap-2">
                  {canManageMembers && member.userId !== currentUserId ? (
                    <select
                      aria-label={`Role for ${member.user.email}`}
                      value={member.role}
                      disabled={pending}
                      onChange={(event) => changeRole(member.id, event.target.value)}
                      className="rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-xs font-medium"
                    >
                      <option value="member">member</option>
                      <option value="admin">admin</option>
                      <option value="owner">owner</option>
                    </select>
                  ) : (
                    <span className="rounded-full bg-zinc-100 px-2.5 py-1 text-xs font-medium text-zinc-700">
                      {member.role}
                    </span>
                  )}

                  {canManageMembers && member.userId !== currentUserId && (
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() => removeMember(member)}
                      className="rounded-lg border border-zinc-300 px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 disabled:opacity-50"
                    >
                      Remove
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
        <h2 className="text-base font-semibold tracking-tight">Invite a teammate</h2>
        <p className="mt-1 text-sm text-zinc-600">
          Invitation emails are off for this app. The invited person signs in with this email and
          accepts the invitation from their Invitations page.
        </p>

        {canManageInvitations ? (
          <form onSubmit={inviteMember} className="mt-4 flex flex-wrap items-end gap-3">
            <div className="min-w-[240px] flex-1">
              <label htmlFor="invite-email" className="block text-sm font-medium text-zinc-700">
                Email
              </label>
              <input
                id="invite-email"
                name="email"
                type="email"
                required
                value={inviteEmail}
                onChange={(event) => setInviteEmail(event.target.value)}
                placeholder="teammate@example.com"
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="invite-role" className="block text-sm font-medium text-zinc-700">
                Role
              </label>
              <select
                id="invite-role"
                name="role"
                value={inviteRole}
                onChange={(event) => setInviteRole(event.target.value as 'owner' | 'admin' | 'member')}
                className={inputClass}
              >
                <option value="member">member</option>
                <option value="admin">admin</option>
                <option value="owner">owner</option>
              </select>
            </div>
            <button
              type="submit"
              disabled={pending}
              className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800 disabled:opacity-50"
            >
              Send invitation
            </button>
          </form>
        ) : (
          <p className="mt-3 text-sm text-zinc-500">
            Only owners and admins can invite members.
          </p>
        )}

        <div className="mt-5">
          <h3 className="text-sm font-semibold text-zinc-900">Pending invitations</h3>
          {!canManageInvitations ? (
            <p className="mt-2 text-sm text-zinc-500">
              Only owners and admins can view pending invitations.
            </p>
          ) : invitations.length === 0 ? (
            <p className="mt-2 text-sm text-zinc-500">No pending invitations.</p>
          ) : (
            <ul className="mt-2 divide-y divide-zinc-200">
              {invitations.map((invitation) => (
                <li
                  key={invitation.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-2.5"
                >
                  <div>
                    <p className="text-sm text-zinc-900">{invitation.email}</p>
                    <p className="text-xs text-zinc-500">
                      role: {invitation.role} · status: {invitation.status}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => cancelInvitation(invitation.id)}
                    className="rounded-lg border border-zinc-300 px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 disabled:opacity-50"
                  >
                    Cancel
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <section className="rounded-2xl border border-red-200 bg-white p-5 shadow-sm">
        <h2 className="text-base font-semibold tracking-tight text-red-700">Danger zone</h2>
        <p className="mt-1 text-sm text-zinc-600">
          Leaving or deleting a workspace removes your access to its projects.
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <button
            type="button"
            disabled={pending}
            onClick={leaveOrganization}
            className="rounded-lg border border-zinc-300 px-3.5 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-50 disabled:opacity-50"
          >
            Leave workspace
          </button>
          {canDeleteOrganization && (
            <button
              type="button"
              disabled={pending}
              onClick={deleteOrganization}
              className="rounded-lg border border-red-300 bg-red-50 px-3.5 py-2 text-sm font-medium text-red-700 hover:bg-red-100 disabled:opacity-50"
            >
              Delete workspace
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
```

A few details in this component are worth calling out:

- **`checkRolePermission()` uses the `permissions` key.** It returns `true` or `false` for the current role. Hiding a button is a usability aid, not the security boundary: the Organization plugin also rejects unauthorized organization mutations on the server.
- **Members can list members but not invitations.** `listInvitations()` returns an error for the member role, so the component only fetches invitations when `canManageInvitations` is true.
- **Invitations are filtered to `pending`.** `listInvitations()` can return invitations with other statuses, so filter on `status === 'pending'` before showing them as pending.
- **Destructive actions do a full navigation.** After leaving or deleting a workspace, the app clears the active organization and navigates to `/onboarding` with `window.location.assign()`, which avoids showing a stale cached onboarding view.
- **Last-owner errors come from the plugin.** If the only owner tries to leave, `organization.leave()` returns an error and the page shows it.

The members page shows the workspace name form, the member list, pending invitations, and the danger zone:

![Teamspace members and invitations page with the workspace name, member list, pending invitation, and danger zone](/docs/guides/teamspace-members.png)

### Add the invitations inbox

A signed-in user can also have pending invitations when they already belong to a workspace. Add `/invitations` so they can accept or decline without going back through onboarding.

Create `app/invitations/page.tsx`:

```tsx filename="app/invitations/page.tsx" showLineNumbers
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Suspense } from 'react';
import { signOut } from '@/app/actions/auth';
import { InvitationsInbox } from '@/components/invitations-inbox';
import { auth } from '@/lib/auth/server';

export default function InvitationsPage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center text-sm text-zinc-500">
          Loading invitations...
        </main>
      }
    >
      <InvitationsContent />
    </Suspense>
  );
}

async function InvitationsContent() {
  const { data: session } = await auth.getSession({
    query: { disableCookieCache: 'true' },
  });

  if (!session?.user) {
    redirect('/auth/sign-in');
  }

  if (!session.user.emailVerified) {
    redirect(`/auth/verify-email?email=${encodeURIComponent(session.user.email)}`);
  }

  const { data: invitations } = await auth.organization.listUserInvitations();
  const pending = (invitations ?? []).filter((invitation) => invitation.status === 'pending');

  return (
    <div className="min-h-screen">
      <header className="border-b border-zinc-200 bg-white">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-4 px-4 py-3">
          <Link
            href="/dashboard"
            className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/15 text-sm font-bold text-emerald-600"
          >
            T
          </Link>
          <nav className="flex items-center gap-4 text-sm text-zinc-600">
            <Link href="/dashboard" className="hover:text-zinc-900">
              Dashboard
            </Link>
            <span className="hidden text-zinc-500 sm:inline">{session.user.email}</span>
            <form action={signOut}>
              <button type="submit" className="font-medium text-zinc-900 hover:underline">
                Sign out
              </button>
            </form>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-8">
        <h1 className="text-3xl font-semibold tracking-tight">Your invitations</h1>
        <p className="mt-1 text-sm text-zinc-600">
          Accept an invitation to join a workspace, or decline it to ignore the invite.
        </p>

        <div className="mt-8">
          <InvitationsInbox
            invitations={pending.map((invitation) => ({
              id: invitation.id,
              email: invitation.email,
              role: invitation.role,
              organizationId: invitation.organizationId,
              organizationName: invitation.organizationName,
            }))}
          />
        </div>
      </main>
    </div>
  );
}
```

Create `components/invitations-inbox.tsx`:

```tsx filename="components/invitations-inbox.tsx" showLineNumbers
'use client';

import { useState } from 'react';
import { authClient } from '@/lib/auth/client';
import { runAuthAction } from '@/lib/auth/run';

type Invitation = {
  id: string;
  email: string;
  role: string;
  organizationId: string;
  organizationName: string;
};

export function InvitationsInbox({ invitations: initialInvitations }: { invitations: Invitation[] }) {
  const [invitations, setInvitations] = useState(initialInvitations);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function acceptInvitation(invitation: Invitation) {
    setPending(true);
    setError(null);

    const accepted = await runAuthAction(() =>
      authClient.organization.acceptInvitation({ invitationId: invitation.id })
    );

    if (accepted.error) {
      setError(accepted.error);
      setPending(false);
      return;
    }

    await runAuthAction(() =>
      authClient.organization.setActive({ organizationId: invitation.organizationId })
    );

    setPending(false);
    window.location.assign('/dashboard');
  }

  async function rejectInvitation(invitation: Invitation) {
    setPending(true);
    setError(null);

    const rejected = await runAuthAction(() =>
      authClient.organization.rejectInvitation({ invitationId: invitation.id })
    );

    setPending(false);

    if (rejected.error) {
      setError(rejected.error);
      return;
    }

    setInvitations((current) => current.filter((item) => item.id !== invitation.id));
  }

  if (invitations.length === 0) {
    return (
      <p className="rounded-2xl border border-dashed border-zinc-300 bg-white p-6 text-sm text-zinc-600">
        You have no pending invitations.
      </p>
    );
  }

  return (
    <div className="space-y-3">
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
          {error}
        </div>
      )}

      {invitations.map((invitation) => (
        <div
          key={invitation.id}
          className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm"
        >
          <div>
            <p className="text-sm font-semibold text-zinc-900">{invitation.organizationName}</p>
            <p className="mt-0.5 text-xs text-zinc-500">
              Invited as {invitation.role} · {invitation.email}
            </p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={pending}
              onClick={() => acceptInvitation(invitation)}
              className="rounded-lg bg-zinc-900 px-3 py-2 text-xs font-medium text-white hover:bg-zinc-800 disabled:opacity-50"
            >
              Accept
            </button>
            <button
              type="button"
              disabled={pending}
              onClick={() => rejectInvitation(invitation)}
              className="rounded-lg border border-zinc-300 px-3 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-50 disabled:opacity-50"
            >
              Decline
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}
```

Accepting an invitation makes the workspace the active one. The next dashboard request reads the fresh session, sees the new `activeOrganizationId`, and shows that workspace's projects.

## Test the app end to end

Start the development server:

```bash filename="Terminal"
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) and run through these flows. Use a private browser window or sign out between users so each user gets a separate session.

1. **Sign up and verify.** Sign up as `alice@example.com`. Managed Better Auth sends a 6-digit verification code. Enter it on the verify page.
2. **Provision a workspace.** Onboarding shows the create workspace form with a default name and slug. Keep **Alice Rivera's workspace** and create it. You land on the dashboard as its owner.
3. **Create a project.** Add a project named **Website redesign**. It appears in the project list.
4. **Invite a teammate.** Open **Members**, invite `bob@example.com` as **admin**, and check that the invitation appears under **Pending invitations**.
5. **Accept the invitation as Bob.** Sign up as `bob@example.com` in a private window, verify the email, and accept the invitation on onboarding. Bob lands in Alice's workspace and sees **Website redesign**. Bob's members page shows the admin role and the invite form, but not the delete workspace button.
6. **Switch workspaces.** As Alice, create a second workspace named **Acme Labs** from the dashboard sidebar. It appears in the switcher while Alice's workspace stays active. Switch to **Acme Labs**, create a project there, and switch back. Each workspace shows only its own projects.
7. **Change roles and remove members.** As Alice, change Bob's role from admin to member and back, then remove Bob. Bob's next request no longer has access to the workspace and redirects him to sign in; signing in again takes him to onboarding. As a member, Bob sees the member list but not role controls or pending invitations.
8. **Test invitations in both places.** Invite a user who already belongs to a workspace and accept from **Invitations**. Cancel a pending invitation and confirm it disappears from the pending list.
9. **Test leave and delete.** As the only owner, try **Leave workspace**. The plugin returns an error because an organization must keep an owner. Delete a workspace as an owner and confirm the app returns you to onboarding (or activates a remaining workspace) and its projects are gone from Postgres.

</Steps>

## Production considerations

### Keep server-side session reads fresh

The examples pass `disableCookieCache: 'true'` to `auth.getSession()` in server pages and server actions. Managed Better Auth otherwise serves session data from a signed cookie for up to 300 seconds. That cache can lag behind email verification, active workspace switches, role changes, and membership removals. If your app reads the session on every request and needs immediate consistency after those changes, bypass the cache on the server.

### Choose how invitations are delivered

This guide keeps `send_invitation_email` off and handles invitations in the app through `listUserInvitations()`. If you enable **Send Invitation Email** in the plugin configuration, the Organization plugin sends an email with an accept link. That requires verified email at signup and either Better Auth UI's organization components or a custom route at `/auth/accept-invitation?invitationId=<INV_ID>`. You can also subscribe to the `organization.invitation.created` and `organization.invitation.accepted` [webhooks](/docs/auth/guides/webhooks) to send branded emails or provision resources when a user joins.

### Enforce authorization on the server

The client hides controls with `checkRolePermission()`, but server actions are the boundary. `requireActiveMembership()` checks that the signed-in user is still a member of the active workspace before reading or writing projects. For stricter product rules, use the returned `role` to restrict writes, or call the Organization plugin's server methods so it enforces owner and admin permissions. Never trust a workspace ID sent from the browser.

### Handle organization and membership limits

`organization.create()` returns errors when a user reaches the organization limit or when a slug is taken. Invitations return errors when an organization reaches its membership limit or when the last owner tries to leave. Show `error.message` from the SDK or map known error codes to friendlier messages. The Organization plugin's organization limit and membership limit are configured per branch.

### Clean up tenant data

The custom migration adds `ON DELETE CASCADE` from `projects.organization_id` to `neon_auth.organization.id`, so deleting a workspace removes its projects. If your app stores files in Neon Object Storage or rows in other tables, delete or reassign those resources when an owner deletes a workspace. Removing a member does not delete the rows they created, which is usually what you want for shared workspace data.

### Know the plugin's limits

The Organization plugin is in beta. Teams, organization hooks, custom roles, and dynamic access control are not enabled. If you need database-level isolation with JWTs, see [Build a multi-tenant search app with Postgres RLS](/guides/multi-tenant-search-postgres-rls), which uses the `o` JWT claim with the Data API and RLS policies. To test auth changes without touching production, use [branching authentication](/docs/auth/branching-authentication) and give each preview branch its own Managed Better Auth URL.

### Before deploying

Add your production origin as a trusted domain for the branch, set `NEON_AUTH_BASE_URL` to that branch's Auth URL, generate a new `NEON_AUTH_COOKIE_SECRET`, and configure a custom email provider for verification codes. Review the [Managed Better Auth production checklist](/docs/auth/production-checklist) before you ship.

## Resources

- [Managed Better Auth organization plugin](/docs/auth/guides/plugins/organization)
- [Managed Better Auth overview](/docs/auth/overview)
- [Email verification](/docs/auth/guides/email-verification)
- [Next.js server SDK reference](/docs/auth/reference/nextjs-server)
- [Client SDK reference](/docs/auth/reference/javascript-sdk)
- [Managed Better Auth webhooks](/docs/auth/guides/webhooks)
- [Branching authentication](/docs/auth/branching-authentication)
- [Build a multi-tenant search app with Postgres RLS](/guides/multi-tenant-search-postgres-rls)
- [neon-auth-orgs-example](https://github.com/neondatabase/neon-js/tree/main/examples/neon-auth-orgs-example)

<NeedHelp/>
