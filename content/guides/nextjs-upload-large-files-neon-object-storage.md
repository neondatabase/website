---
title: 'Upload large files from Next.js to Neon Object Storage with presigned URLs'
subtitle: 'Stream files up to 10 GiB from the browser to Neon Object Storage using presigned URLs and S3 multipart uploads, with Managed Better Auth for authentication and Lakebase Postgres for metadata.'
author: dhanush-reddy
enableTableOfContents: true
createdAt: '2026-12-13T00:00:00.000Z'
updatedOn: '2026-12-15T17:36:11.015Z'
---

Uploading large files through your Next.js server hits request body limits, ties up server memory and bandwidth, and times out on slow connections. With presigned URLs and [Neon Object Storage](/docs/storage/overview), your Next.js API handles only authentication and metadata while the browser streams file bytes straight to your bucket.

Because Object Storage, [Lakebase Postgres](/docs/postgres/overview), and [Managed Better Auth](/docs/auth/overview) live in the same Neon project, you can authenticate uploads, store verified metadata, and manage user access without setting up a separate storage or auth provider.

In this guide, you'll build **Uploaddeck**, an authenticated Next.js file uploader that:

- Gates access with Managed Better Auth so users only see and download their own files
- Streams files up to 100 MiB with a single presigned `PUT` URL, and switches larger files to chunked S3 multipart upload with retries and cancellation
- Verifies each uploaded object's real size with `HeadObject` before saving metadata to Lakebase Postgres

<CopyPrompt
  src="/prompts/nextjs-upload-large-files-neon-object-storage-prompt.md"
  description="Use this prompt to customize the guide and build it with your AI agent."
  buttonText="Copy prompt"
/>

## Prerequisites

1. **Node.js 22 or later:** Download from [nodejs.org](https://nodejs.org/).
2. **A Neon account:** Sign up on the Free plan at [console.neon.tech](https://console.neon.tech/signup).
3. **The Neon CLI**, installed and authenticated:

   ```bash filename="Terminal"
   npm i -g neon@latest
   neon login
   ```

   See the [Neon CLI quickstart](/docs/cli/quickstart) for more details.

<Steps>

## Set up the Next.js project

Create a new Next.js App Router project and install the AWS S3 SDK, `pg`, and the Managed Better Auth SDK:

```bash filename="Terminal"
npx create-next-app@latest uploaddeck --yes
cd uploaddeck
npm install @aws-sdk/client-s3 @aws-sdk/s3-request-presigner pg @neon/auth@latest
npm install -D @types/pg
```

The `@aws-sdk/*` packages sign presigned `PUT` and `GET` URLs and verify uploaded objects with `HeadObjectCommand`. The `pg` driver queries Lakebase Postgres over a connection pool, and `@neon/auth` handles session cookies, auth route proxying, and middleware protection.

Optionally, add the Neon agent skills so coding assistants such as Claude Code and Cursor have context for Neon, Lakebase Postgres, Object Storage, and Managed Better Auth:

```bash filename="Terminal"
neon skills -s neon -s neon-postgres -s neon-object-storage -s neon-auth
```

## Create a Neon project

Run `neon link` in your project root to create a Neon project and initialize a `neon.ts` configuration file:

```bash filename="Terminal"
neon link
```

Follow the prompts:

1. **Organization:** Select your organization.
2. **Project:** Choose **Create new project** and name it (for example, `uploaddeck`).
3. **Region:** Choose **AWS US East (N. Virginia)** (`aws-us-east-1`), **AWS US East (Ohio)** (`aws-us-east-2`), **AWS Europe (Frankfurt)** (`aws-eu-central-1`), or **AWS Asia Pacific (Singapore)** (`aws-ap-southeast-1`). Object Storage is currently available in these regions and expanding toward [all regions](/docs/introduction/regions).
4. **Setup as code:** Accept **Manage this project's Neon setup as code**, then select **Managed Better Auth** and **Object Storage**. Postgres is always included.

The `neon link` command creates `neon.ts` and `.env.local` in your project root. The `neon.ts` file declares your project's Managed Better Auth and Object Storage resources:

```ts filename="neon.ts"
import { defineConfig } from "@neon/config/v1";

export default defineConfig({
  auth: true,
  buckets: {
    uploads: { access: "private" },
  },
  branch: (branch) => {
    if (branch.isDefault) { return {}; }
    if (!branch.exists) { return { ttl: "7d" }; }
    return {};
  },
});
```

The configuration file specifies:

- `auth: true`: Enables Managed Better Auth on the branch.
- `buckets.uploads`: Provisions a private Object Storage bucket named `uploads`, requiring a presigned URL or signed S3 request to read or write.
- `branch`: Sets a 7-day TTL on new non-default branches while keeping the default branch persistent.

Run `neon deploy` to provision these Managed Better Auth and Object Storage resources on your default branch:

```bash filename="Terminal"
neon deploy
```

Your `.env.local` file should now contain the `DATABASE_URL`, `NEON_AUTH_BASE_URL`, and `AWS_*` variables for your project.

## Update the environment file

Managed Better Auth requires a 32-byte secret for signing session cookies. Generate one with `openssl rand -base64 32` and append it to `.env.local`:

```bash filename="Terminal"
printf '\nNEON_AUTH_COOKIE_SECRET="%s"\n' "$(openssl rand -base64 32)" >> .env.local
```

Your `.env.local` file should look like this:

```env filename=".env.local"
# Written by the Neon CLI
DATABASE_URL="postgresql://alex:AbC123dEf@ep-cool-darkness-123456-pooler.us-east-1.aws.neon.tech/dbname?sslmode=require&channel_binding=require"
DATABASE_URL_UNPOOLED="postgresql://alex:AbC123dEf@ep-cool-darkness-123456.us-east-1.aws.neon.tech/dbname?sslmode=require&channel_binding=require"
NEON_BRANCH="main"
NEON_BRANCH_ID="br-cool-darkness-a1b2c3d4"
NEON_AUTH_BASE_URL="https://ep-cool-darkness-123456.neonauth.us-east-1.aws.neon.tech/dbname/auth"
NEON_AUTH_JWKS_URL="https://ep-cool-darkness-123456.neonauth.us-east-1.aws.neon.tech/dbname/auth/.well-known/jwks.json"
AWS_ACCESS_KEY_ID="nak_live_..."
AWS_SECRET_ACCESS_KEY="nsk_live_..."
AWS_ENDPOINT_URL_S3="https://br-cool-darkness-a1b2c3d4.storage.c-2.us-east-1.aws.neon.tech"
AWS_REGION="us-east-1"

# Generated locally for session cookie signing
NEON_AUTH_COOKIE_SECRET="your-generated-32-byte-secret"
```

## Create the uploads table

Managed Better Auth stores users in the `neon_auth."user"` table. Create an `uploads` table to track each user's uploaded objects, their original filenames, MIME types, and byte counts. Run the following command in your terminal (which uses the `DATABASE_URL` from `.env.local`):

```bash filename="Terminal"
neon psql main -- -c 'CREATE TABLE IF NOT EXISTS uploads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES neon_auth."user"(id) ON DELETE CASCADE,
  object_key text NOT NULL UNIQUE,
  filename text NOT NULL,
  content_type text NOT NULL,
  size_bytes bigint NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS uploads_user_created_idx
  ON uploads (user_id, created_at DESC);'
```

The schema ties every upload to its owner

- `user_id` references `neon_auth."user"(id)` with `ON DELETE CASCADE`, removing upload rows when a user is deleted.
- `object_key` uniquely identifies the S3 object, while `filename`, `content_type`, and `size_bytes` store verified metadata.

## Configure the Postgres and S3 clients

Create a shared Postgres connection pool that your API routes use to store and query upload metadata. Create `lib/db.ts` with the following code:

```ts filename="lib/db.ts" showLineNumbers
import { Pool } from 'pg';

export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 5,
});

pool.on('error', (err) => {
  console.error('Unexpected Postgres pool error:', err);
});
```

Next, create the Object Storage client and shared upload helpers. Create `lib/s3.ts` with the following code:

```ts filename="lib/s3.ts" showLineNumbers
import { S3Client } from '@aws-sdk/client-s3';

export const BUCKET = process.env.UPLOADS_BUCKET ?? 'uploads';
export const UPLOAD_TTL_SECONDS = 900; // 15 minutes
export const DOWNLOAD_TTL_SECONDS = 3_600; // 1 hour
export const MAX_SINGLE_PUT_BYTES = 5 * 1024 * 1024 * 1024; // 5 GiB single-request PUT limit
export const MAX_FILE_BYTES = 10 * 1024 * 1024 * 1024; // 10 GiB multipart limit
export const MIME_TYPE_RE = /^[\w.+-]+\/[\w.+-]+$/;

let s3: S3Client | undefined;

export function getS3(): S3Client {
  if (!s3) {
    const endpoint = process.env.AWS_ENDPOINT_URL_S3;
    const region = process.env.AWS_REGION;
    const accessKeyId = process.env.AWS_ACCESS_KEY_ID;
    const secretAccessKey = process.env.AWS_SECRET_ACCESS_KEY;
    if (!endpoint || !region || !accessKeyId || !secretAccessKey) {
      throw new Error('Missing Object Storage AWS_* environment variables');
    }

    s3 = new S3Client({
      region,
      endpoint,
      credentials: { accessKeyId, secretAccessKey },
      forcePathStyle: true,
      requestChecksumCalculation: 'WHEN_REQUIRED', // Avoids empty-body CRC32 checksums in presigned PUTs
    });
  }
  return s3;
}

export function safeFilename(value: string): string | null {
  const name = value.split(/[\\/]/).pop() ?? '';
  const cleaned = name.replace(/[^A-Za-z0-9._-]+/g, '-').replace(/^[-.]+/, '').slice(0, 120);
  return cleaned || null;
}

export function isValidObjectKey(key: unknown): key is string {
  return typeof key === 'string' && key.length > 0 && !key.includes('..') && !key.startsWith('/');
}

export function isS3NotFound(error: unknown): boolean {
  const e = error as { name?: string; $metadata?: { httpStatusCode?: number } };
  return e?.name === 'NotFound' || e?.name === 'NoSuchKey' || e?.$metadata?.httpStatusCode === 404;
}
```

This module centralizes Object Storage configuration and helpers:

- **Constants:** Share `BUCKET`, presigned URL TTLs (15 min upload / 1 hr download), and Neon Object Storage's object limits (`MAX_SINGLE_PUT_BYTES` at 5 GiB, `MAX_FILE_BYTES` at 10 GiB). Lower `MAX_FILE_BYTES` if you want a stricter app-level cap.
- **`getS3()`:** Lazily reuses one `S3Client` with `forcePathStyle: true` (required for Object Storage path-style URLs) and `requestChecksumCalculation: 'WHEN_REQUIRED'` (prevents AWS SDK v3 from embedding an empty-body CRC32 checksum that breaks browser `PUT` signatures).
- `safeFilename()`, `isValidObjectKey()`, and `isS3NotFound()` are utility functions that help ensure the integrity and security of uploaded files

## Configure Managed Better Auth

Set up the server auth instance, browser auth client, auth API proxy route, and route middleware so only signed-in users can access the uploader.

Create the server auth instance in `lib/auth/server.ts`:

```ts filename="lib/auth/server.ts" showLineNumbers
import { createNeonAuth } from '@neon/auth/next/server';

export const auth = createNeonAuth({
  baseUrl: process.env.NEON_AUTH_BASE_URL!,
  cookies: {
    secret: process.env.NEON_AUTH_COOKIE_SECRET!,
  },
});
```

`createNeonAuth()` points the server-side `auth` client at your branch's `NEON_AUTH_BASE_URL` and signs session cookies with `NEON_AUTH_COOKIE_SECRET`. You'll import this `auth` object across your Server Actions, middleware, and upload Route Handlers.

Next, create the browser auth client in `lib/auth/client.ts`:

```ts filename="lib/auth/client.ts" showLineNumbers
'use client';

import { createAuthClient } from '@neon/auth/next';

export const authClient = createAuthClient();
```

`createAuthClient()` creates a client-side auth helper that routes browser auth calls through `/api/auth/*`. You'll use it in your sign-in form to start Google OAuth sign-in.

Create `app/api/auth/[...path]/route.ts` to proxy auth requests to your branch's Managed Better Auth service:

```ts filename="app/api/auth/[...path]/route.ts" showLineNumbers
import { auth } from '@/lib/auth/server';

export const { GET, POST, PUT, PATCH, DELETE } = auth.handler();
```

`auth.handler()` exports the HTTP methods Managed Better Auth expects and forwards requests under `/api/auth/*` to your branch's auth service while keeping session cookies on your app's origin.

Create `proxy.ts` in the project root to protect app pages and redirect unauthenticated visitors on `/` to `/auth/sign-in`:

```ts filename="proxy.ts" showLineNumbers
import { auth } from '@/lib/auth/server';

export default auth.middleware({
  loginUrl: '/auth/sign-in',
});

export const config = {
  matcher: [
    // Protect app pages; /api/uploads/* handlers check auth.getSession() and return 401 JSON
    '/((?!api/uploads|_next/static|_next/image|favicon.ico).*)',
  ],
};
```

`auth.middleware()` checks for an active session on matched routes and redirects unauthenticated visitors to `/auth/sign-in`, while leaving `/api/auth`, `/auth/sign-in`, and `/auth/sign-up` public by default. The `matcher` skips Next.js static assets and `api/uploads` so your upload Route Handlers can gate access themselves and return JSON errors instead of redirecting.

## Add sign-in and sign-up pages

Add email/password Server Actions, a shared auth form (Google OAuth plus email/password), and the `/auth/sign-in` and `/auth/sign-up` routes so `proxy.ts` has dedicated sign-in pages.

This step uses Server Actions and a custom form to keep dependencies minimal. The code below is adapted for this guide's UI. For the underlying SDK methods, session handling, and middleware setup, see [Use Managed Better Auth with Next.js (API methods)](/docs/auth/quick-start/nextjs-api-only). If you prefer pre-built sign-in, password reset, social OAuth, and user menu components, see the [UI Components Reference](/docs/auth/reference/ui-components).

<details>
<summary>View code: app/auth/actions.ts (email/password Server Actions)</summary>

```ts filename="app/auth/actions.ts" showLineNumbers
'use server';

import { redirect } from 'next/navigation';
import { auth } from '@/lib/auth/server';

export type AuthActionState = { error: string } | null;

export async function signUpWithEmail(
  _prevState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const name = String(formData.get('name') ?? '').trim();
  const email = String(formData.get('email') ?? '').trim();
  const password = String(formData.get('password') ?? '');
  if (!name || !email || !password) {
    return { error: 'Name, email, and password are required.' };
  }

  const { error } = await auth.signUp.email({ name, email, password });
  if (error) return { error: error.message || 'Could not create account.' };
  redirect('/');
}

export async function signInWithEmail(
  _prevState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const email = String(formData.get('email') ?? '').trim();
  const password = String(formData.get('password') ?? '');
  if (!email || !password) {
    return { error: 'Email and password are required.' };
  }

  const { error } = await auth.signIn.email({ email, password });
  if (error) return { error: error.message || 'Invalid email or password.' };
  redirect('/');
}

export async function signOut() {
  await auth.signOut();
  redirect('/auth/sign-in');
}
```

`signUpWithEmail()` and `signInWithEmail()` validate form inputs, call `auth.signUp.email()` or `auth.signIn.email()`, and redirect to `/` (or return an error message for the form). `signOut()` clears the session and redirects to `/auth/sign-in`.

</details>

<details>
<summary>View code: components/auth-form.tsx (Google OAuth and email/password form)</summary>

```tsx filename="components/auth-form.tsx" showLineNumbers
'use client';

import Link from 'next/link';
import { useActionState, useState } from 'react';
import { signInWithEmail, signUpWithEmail } from '@/app/auth/actions';
import { authClient } from '@/lib/auth/client';

const inputClass =
  'mt-1.5 block w-full rounded-lg border border-zinc-300 bg-white px-3.5 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100';

export function AuthForm({ mode }: { mode: 'sign-in' | 'sign-up' }) {
  const isSignUp = mode === 'sign-up';
  const [state, formAction, isPending] = useActionState(
    isSignUp ? signUpWithEmail : signInWithEmail,
    null,
  );
  const [googlePending, setGooglePending] = useState(false);
  const [socialError, setSocialError] = useState<string | null>(null);

  const disabled = isPending || googlePending;
  const errorMessage = socialError ?? state?.error;

  async function handleGoogleSignIn() {
    setGooglePending(true);
    setSocialError(null);
    try {
      await authClient.signIn.social({
        provider: 'google',
        callbackURL: window.location.origin,
      });
    } catch (err) {
      setSocialError(err instanceof Error ? err.message : 'Could not start Google sign-in.');
      setGooglePending(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-zinc-50 px-4 py-12 font-sans text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
      <div className="w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-8 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
        <div className="mb-6 flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/15 text-sm font-bold text-emerald-600 dark:text-emerald-400">
            U
          </span>
          <span className="text-base font-semibold tracking-tight">Uploaddeck</span>
        </div>

        <h1 className="text-2xl font-semibold tracking-tight">
          {isSignUp ? 'Create your account' : 'Welcome back'}
        </h1>
        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
          {isSignUp
            ? 'Sign up to upload and manage your private files.'
            : 'Sign in to access your uploaded files.'}
        </p>

        <button
          type="button"
          onClick={() => void handleGoogleSignIn()}
          disabled={disabled}
          className="mt-6 flex w-full items-center justify-center gap-2.5 rounded-lg border border-zinc-300 bg-white px-4 py-2.5 text-sm font-medium text-zinc-800 transition hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:hover:bg-zinc-800"
        >
          <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4">
            <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
            <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
            <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
            <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
          </svg>
          {googlePending ? 'Redirecting to Google...' : 'Continue with Google'}
        </button>

        <div className="my-5 flex items-center gap-3">
          <div className="h-px flex-1 bg-zinc-200 dark:bg-zinc-800" />
          <span className="text-xs uppercase tracking-wider text-zinc-400">or</span>
          <div className="h-px flex-1 bg-zinc-200 dark:bg-zinc-800" />
        </div>

        <form action={formAction} className="space-y-4">
          {isSignUp && (
            <div>
              <label htmlFor="name" className="block text-sm font-medium text-zinc-700 dark:text-zinc-300">Name</label>
              <input id="name" name="name" type="text" required placeholder="Alex Lopez" className={inputClass} />
            </div>
          )}
          <div>
            <label htmlFor="email" className="block text-sm font-medium text-zinc-700 dark:text-zinc-300">Email</label>
            <input id="email" name="email" type="email" required placeholder="alex@example.com" className={inputClass} />
          </div>
          <div>
            <label htmlFor="password" className="block text-sm font-medium text-zinc-700 dark:text-zinc-300">Password</label>
            <input id="password" name="password" type="password" required minLength={8} placeholder="At least 8 characters" className={inputClass} />
          </div>

          {errorMessage && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
              {errorMessage}
            </div>
          )}

          <button
            type="submit"
            disabled={disabled}
            className="w-full rounded-lg bg-zinc-900 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-emerald-500 dark:text-zinc-950 dark:hover:bg-emerald-400"
          >
            {isPending ? (isSignUp ? 'Creating account...' : 'Signing in...') : isSignUp ? 'Create account' : 'Sign in'}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-zinc-600 dark:text-zinc-400">
          {isSignUp ? 'Already have an account? ' : "Don't have an account? "}
          <Link href={isSignUp ? '/auth/sign-in' : '/auth/sign-up'} className="font-medium text-zinc-900 underline underline-offset-4 hover:text-emerald-600 dark:text-zinc-100 dark:hover:text-emerald-400">
            {isSignUp ? 'Sign in' : 'Sign up'}
          </Link>
        </p>
      </div>
    </main>
  );
}
```

</details>

<details>
<summary>View code: app/auth/sign-in/page.tsx and app/auth/sign-up/page.tsx</summary>

```tsx filename="app/auth/sign-in/page.tsx" showLineNumbers
import { AuthForm } from '@/components/auth-form';

export default function SignInPage() {
  return <AuthForm mode="sign-in" />;
}
```

```tsx filename="app/auth/sign-up/page.tsx" showLineNumbers
import { AuthForm } from '@/components/auth-form';

export default function SignUpPage() {
  return <AuthForm mode="sign-up" />;
}
```

</details>

## Add the upload routes

You'll create two upload routes: a single-request presigned `PUT` for files up to 5 GiB, and an S3 multipart upload for files up to 10 GiB. The table below summarizes the differences:

| Upload mode                        | Route                         | Best for                                           | Max object size on Neon | Reliability                                                   |
| ---------------------------------- | ----------------------------- | -------------------------------------------------- | ----------------------- | ------------------------------------------------------------- |
| **Single-request presigned `PUT`** | `POST /api/uploads/presign`   | Files up to 100 MiB (simplest, one upload request) | 5 GiB                   | Network drops restart from byte 0                             |
| **S3 multipart upload**            | `POST /api/uploads/multipart` | Files over 100 MiB or unreliable connections       | 10 GiB                  | Concurrent 10 MiB parts, per-part retries, clean cancel/abort |

Create both files below to enable automatic switching, or copy only the tab your app needs:

<Tabs labels={["Single-request PUT (up to 5 GiB)", "Multipart upload (up to 10 GiB)"]}>

<TabItem>

Create `app/api/uploads/presign/route.ts` to validate upload metadata and return a short-lived presigned `PUT` URL:

```ts filename="app/api/uploads/presign/route.ts" showLineNumbers collapse={1-13, 22-60}
import { randomUUID } from 'node:crypto';
import { NextResponse, connection } from 'next/server';
import { PutObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { auth } from '@/lib/auth/server';
import {
  BUCKET,
  MAX_SINGLE_PUT_BYTES,
  MIME_TYPE_RE,
  UPLOAD_TTL_SECONDS,
  getS3,
  safeFilename,
} from '@/lib/s3';

export async function POST(request: Request) {
  await connection();
  const { data: session } = await auth.getSession();
  if (!session?.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    return NextResponse.json({ error: 'Expected JSON object' }, { status: 400 });
  }

  const { filename: rawFilename, contentType: rawContentType, size } = body as {
    filename?: unknown;
    contentType?: unknown;
    size?: unknown;
  };

  const cleaned = typeof rawFilename === 'string' ? safeFilename(rawFilename) : null;
  if (!cleaned) {
    return NextResponse.json({ error: 'Provide a valid filename' }, { status: 400 });
  }

  const contentType =
    typeof rawContentType === 'string' && rawContentType.trim()
      ? rawContentType.trim()
      : 'application/octet-stream';
  if (!MIME_TYPE_RE.test(contentType)) {
    return NextResponse.json({ error: 'contentType must be a valid MIME type' }, { status: 400 });
  }

  if (typeof size !== 'number' || !Number.isFinite(size) || size <= 0) {
    return NextResponse.json({ error: 'size must be a positive number of bytes' }, { status: 400 });
  }
  if (size > MAX_SINGLE_PUT_BYTES) {
    return NextResponse.json(
      { error: 'Files over 5 GiB require multipart upload' },
      { status: 413 },
    );
  }

  const key = `users/${session.user.id}/${randomUUID()}-${cleaned}`;

  try {
    const uploadUrl = await getSignedUrl(
      getS3(),
      new PutObjectCommand({ Bucket: BUCKET, Key: key, ContentType: contentType }),
      { expiresIn: UPLOAD_TTL_SECONDS, signableHeaders: new Set(['content-type']) },
    );

    return NextResponse.json(
      { key, filename: cleaned, uploadUrl, method: 'PUT', headers: { 'content-type': contentType }, expiresIn: UPLOAD_TTL_SECONDS },
      { status: 201 },
    );
  } catch (error) {
    console.error('Could not sign upload URL:', error);
    return NextResponse.json({ error: 'Could not create the upload URL' }, { status: 502 });
  }
}
```

`POST /api/uploads/presign` checks the session after `await connection()` (returning `401` if signed out), validates the filename, MIME type, and size (rejecting files over 5 GiB with `413`), builds a user-scoped key under `users/${session.user.id}/`, and returns a 15-minute presigned `PUT` URL that requires the exact signed `content-type` header.

</TabItem>

<TabItem>

Create `app/api/uploads/multipart/route.ts` to initiate S3 multipart uploads, presign individual part uploads, complete the assembled object, and abort failed or canceled uploads:

```ts filename="app/api/uploads/multipart/route.ts" showLineNumbers collapse={1-19, 28-37}
import { randomUUID } from 'node:crypto';
import { NextResponse, connection } from 'next/server';
import {
  AbortMultipartUploadCommand,
  CompleteMultipartUploadCommand,
  CreateMultipartUploadCommand,
  UploadPartCommand,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { auth } from '@/lib/auth/server';
import {
  BUCKET,
  MAX_FILE_BYTES,
  MIME_TYPE_RE,
  UPLOAD_TTL_SECONDS,
  getS3,
  isValidObjectKey,
  safeFilename,
} from '@/lib/s3';

export async function POST(request: Request) {
  await connection();
  const { data: session } = await auth.getSession();
  if (!session?.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let body: Record<string, unknown>;
  try {
    const parsed = await request.json();
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
      return NextResponse.json({ error: 'Expected JSON object' }, { status: 400 });
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const s3 = getS3();
  const userPrefix = `users/${session.user.id}/`;

  try {
    if (body.action === 'create') {
      const cleaned = typeof body.filename === 'string' ? safeFilename(body.filename) : null;
      if (!cleaned) return NextResponse.json({ error: 'Provide a valid filename' }, { status: 400 });

      const contentType =
        typeof body.contentType === 'string' && body.contentType.trim()
          ? body.contentType.trim()
          : 'application/octet-stream';
      if (!MIME_TYPE_RE.test(contentType)) {
        return NextResponse.json({ error: 'contentType must be a valid MIME type' }, { status: 400 });
      }

      const size = body.size;
      if (typeof size !== 'number' || !Number.isFinite(size) || size <= 0) {
        return NextResponse.json({ error: 'size must be a positive number of bytes' }, { status: 400 });
      }
      if (size > MAX_FILE_BYTES) {
        return NextResponse.json(
          { error: `File exceeds the ${MAX_FILE_BYTES / (1024 * 1024 * 1024)} GiB limit` },
          { status: 413 },
        );
      }

      const key = `${userPrefix}${randomUUID()}-${cleaned}`;
      const res = await s3.send(
        new CreateMultipartUploadCommand({ Bucket: BUCKET, Key: key, ContentType: contentType }),
      );
      if (!res.UploadId) {
        return NextResponse.json({ error: 'Could not start multipart upload' }, { status: 502 });
      }
      return NextResponse.json({ key, filename: cleaned, uploadId: res.UploadId }, { status: 201 });
    }

    const { key, uploadId } = body;
    if (!isValidObjectKey(key) || typeof uploadId !== 'string' || !uploadId) {
      return NextResponse.json({ error: 'Provide a valid key and uploadId' }, { status: 400 });
    }
    if (!key.startsWith(userPrefix)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    if (body.action === 'sign-part') {
      const partNumber = body.partNumber;
      if (!Number.isInteger(partNumber) || (partNumber as number) < 1 || (partNumber as number) > 10_000) {
        return NextResponse.json({ error: 'partNumber must be an integer between 1 and 10000' }, { status: 400 });
      }
      const uploadUrl = await getSignedUrl(
        s3,
        new UploadPartCommand({
          Bucket: BUCKET,
          Key: key,
          UploadId: uploadId,
          PartNumber: partNumber as number,
        }),
        { expiresIn: UPLOAD_TTL_SECONDS },
      );
      return NextResponse.json({ partNumber, uploadUrl });
    }

    if (body.action === 'complete') {
      const rawParts = body.parts;
      if (!Array.isArray(rawParts) || rawParts.length === 0) {
        return NextResponse.json({ error: 'Provide at least one uploaded part' }, { status: 400 });
      }
      const parts = rawParts
        .map((p) => ({
          PartNumber: Number((p as { partNumber?: unknown })?.partNumber),
          ETag: String((p as { etag?: unknown })?.etag ?? ''),
        }))
        .sort((a, b) => a.PartNumber - b.PartNumber);

      if (parts.some((p) => !Number.isInteger(p.PartNumber) || p.PartNumber < 1 || !p.ETag)) {
        return NextResponse.json({ error: 'Each part requires a valid partNumber and etag' }, { status: 400 });
      }

      await s3.send(
        new CompleteMultipartUploadCommand({
          Bucket: BUCKET,
          Key: key,
          UploadId: uploadId,
          MultipartUpload: { Parts: parts },
        }),
      );
      return NextResponse.json({ key });
    }

    if (body.action === 'abort') {
      await s3.send(new AbortMultipartUploadCommand({ Bucket: BUCKET, Key: key, UploadId: uploadId }));
      return NextResponse.json({ aborted: true });
    }

    return NextResponse.json({ error: 'Unknown multipart action' }, { status: 400 });
  } catch (error) {
    console.error('Multipart upload error:', error);
    return NextResponse.json({ error: 'Multipart upload request failed' }, { status: 502 });
  }
}
```

`POST /api/uploads/multipart` handles four S3 lifecycle actions behind one authenticated endpoint: `create` validates metadata (up to 10 GiB) and starts an upload with a user-scoped key, `sign-part` checks key ownership and presigns a 15-minute `UploadPartCommand` URL for a part number, `complete` sorts the uploaded `{ partNumber, etag }` pairs and assembles the final object, and `abort` cancels an upload and frees its partial chunks.

</TabItem>

</Tabs>

## Add the confirm and list routes

Add the Route Handler that lists a signed-in user's uploads (`GET`) and verifies finished uploads against Object Storage before saving metadata to Postgres (`POST`). Both single-request `PUT` and completed multipart uploads call this same confirmation route. Create `app/api/uploads/route.ts` with the following code:

```ts filename="app/api/uploads/route.ts" showLineNumbers collapse={1-32, 64-73}
import { NextResponse, connection } from 'next/server';
import { DeleteObjectCommand, HeadObjectCommand } from '@aws-sdk/client-s3';
import { auth } from '@/lib/auth/server';
import { pool } from '@/lib/db';
import {
  BUCKET,
  MAX_FILE_BYTES,
  getS3,
  isS3NotFound,
  isValidObjectKey,
  safeFilename,
} from '@/lib/s3';

type UploadRow = {
  id: string;
  object_key: string;
  filename: string;
  content_type: string;
  size_bytes: string;
  created_at: Date;
};

function formatUpload(row: UploadRow) {
  return {
    id: row.id,
    objectKey: row.object_key,
    filename: row.filename,
    contentType: row.content_type,
    sizeBytes: Number(row.size_bytes),
    createdAt: row.created_at,
  };
}

export async function GET() {
  await connection();
  const { data: session } = await auth.getSession();
  if (!session?.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { rows } = await pool.query<UploadRow>(
      `SELECT id, object_key, filename, content_type, size_bytes, created_at
         FROM uploads
        WHERE user_id = $1
        ORDER BY created_at DESC
        LIMIT 100`,
      [session.user.id],
    );
    return NextResponse.json({ uploads: rows.map(formatUpload) });
  } catch (error) {
    console.error('Could not list uploads:', error);
    return NextResponse.json({ error: 'Could not list uploads' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  await connection();
  const { data: session } = await auth.getSession();
  if (!session?.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    return NextResponse.json({ error: 'Expected JSON object' }, { status: 400 });
  }

  const { key, filename: rawFilename } = body as { key?: unknown; filename?: unknown };
  if (!isValidObjectKey(key)) {
    return NextResponse.json({ error: 'Provide a valid object key' }, { status: 400 });
  }

  if (!key.startsWith(`users/${session.user.id}/`)) {
    return NextResponse.json({ error: 'You do not have permission to confirm this object' }, { status: 403 });
  }

  const filename =
    (typeof rawFilename === 'string' ? safeFilename(rawFilename) : null) ??
    safeFilename(key) ??
    'upload';

  const s3 = getS3();
  let sizeBytes = 0;
  let contentType = 'application/octet-stream';

  try {
    const head = await s3.send(new HeadObjectCommand({ Bucket: BUCKET, Key: key }));
    sizeBytes = head.ContentLength ?? 0;
    contentType = head.ContentType ?? 'application/octet-stream';
  } catch (error) {
    if (isS3NotFound(error)) {
      return NextResponse.json(
        { error: 'Object not found in bucket. Upload the file before confirming.' },
        { status: 404 },
      );
    }
    console.error('HeadObject failed:', error);
    return NextResponse.json({ error: 'Could not verify the uploaded object' }, { status: 502 });
  }

  if (sizeBytes <= 0 || sizeBytes > MAX_FILE_BYTES) {
    await s3.send(new DeleteObjectCommand({ Bucket: BUCKET, Key: key })).catch(() => {});
    const isEmpty = sizeBytes <= 0;
    return NextResponse.json(
      {
        error: isEmpty
          ? 'Uploaded object is empty and was removed'
          : `File exceeds the ${MAX_FILE_BYTES / (1024 * 1024 * 1024)} GiB limit and was removed`,
      },
      { status: isEmpty ? 400 : 413 },
    );
  }

  try {
    const { rows } = await pool.query<UploadRow>(
      `INSERT INTO uploads (user_id, object_key, filename, content_type, size_bytes)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (object_key) DO UPDATE
         SET filename = EXCLUDED.filename
       WHERE uploads.user_id = EXCLUDED.user_id
       RETURNING id, object_key, filename, content_type, size_bytes, created_at`,
      [session.user.id, key, filename, contentType, sizeBytes],
    );
    return NextResponse.json({ upload: formatUpload(rows[0]) }, { status: 201 });
  } catch (error) {
    console.error('Could not record upload metadata:', error);
    return NextResponse.json({ error: 'Could not save upload metadata' }, { status: 500 });
  }
}
```

`GET /api/uploads` returns up to 100 of the caller's newest uploads. `POST /api/uploads` verifies the session and that `key` starts with `users/${session.user.id}/` (`403` otherwise), uses `HeadObjectCommand` to read the object's real `ContentLength` and `ContentType` from Object Storage (since a modified client can lie about `size` when requesting an upload), deletes empty or oversized objects with `DeleteObjectCommand`, and inserts the metadata with `ON CONFLICT (object_key) DO UPDATE ... WHERE uploads.user_id = EXCLUDED.user_id` so retried confirmations don't duplicate rows or change ownership.

## Add the download route

Add the Route Handler that checks file ownership in Postgres and signs a temporary presigned `GET` URL for downloading. Create `app/api/uploads/download/route.ts` with the following code:

```ts filename="app/api/uploads/download/route.ts" showLineNumbers
import { NextResponse, connection } from 'next/server';
import { GetObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { auth } from '@/lib/auth/server';
import { pool } from '@/lib/db';
import { BUCKET, DOWNLOAD_TTL_SECONDS, getS3, isValidObjectKey } from '@/lib/s3';

export async function GET(request: Request) {
  await connection();
  const { data: session } = await auth.getSession();
  if (!session?.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const key = new URL(request.url).searchParams.get('key');
  if (!isValidObjectKey(key)) {
    return NextResponse.json({ error: 'Provide a valid key' }, { status: 400 });
  }

  let rows: { filename: string }[];
  try {
    ({ rows } = await pool.query<{ filename: string }>(
      'SELECT filename FROM uploads WHERE object_key = $1 AND user_id = $2',
      [key, session.user.id],
    ));
  } catch (error) {
    console.error('Could not look up upload:', error);
    return NextResponse.json({ error: 'Could not look up upload' }, { status: 500 });
  }

  if (rows.length === 0) {
    return NextResponse.json({ error: 'Upload not found' }, { status: 404 });
  }

  const safeName = rows[0].filename.replace(/["\\]/g, '') || 'download';

  try {
    const downloadUrl = await getSignedUrl(
      getS3(),
      new GetObjectCommand({
        Bucket: BUCKET,
        Key: key,
        ResponseContentDisposition: `attachment; filename="${safeName}"`,
      }),
      { expiresIn: DOWNLOAD_TTL_SECONDS },
    );
    return NextResponse.json({ key, downloadUrl, expiresIn: DOWNLOAD_TTL_SECONDS });
  } catch (error) {
    console.error('Could not sign download URL:', error);
    return NextResponse.json({ error: 'Could not create the download URL' }, { status: 502 });
  }
}
```

`GET /api/uploads/download` verifies the session, validates the `key` query parameter, and looks up the file with `WHERE object_key = $1 AND user_id = $2`. Returning `404` when no row matches prevents users from generating download links for another account's objects. When the row exists, it signs a `GetObjectCommand` valid for `DOWNLOAD_TTL_SECONDS` (1 hour) and sets `ResponseContentDisposition` so the browser saves the file under its original filename instead of the UUID-prefixed object key.

## Build the upload UI

Start by naming the app. Replace the default `metadata` export in `app/layout.tsx` so the browser tab and page previews show the app's name. `create-next-app` already imports the `Metadata` type:

```tsx filename="app/layout.tsx"
// .. other imports

export const metadata: Metadata = {
  title: 'Uploaddeck',
  description: 'Upload large files straight to Neon Object Storage',
};

// .. other layout code
```

Next, create the browser upload helper in `lib/upload-client.ts`. It streams files up to 100 MiB with a single presigned `PUT` and automatically switches larger files (up to 10 GiB) to concurrent 10 MiB multipart chunks with per-part retries and cancellation:

```ts filename="lib/upload-client.ts" showLineNumbers collapse={11-61}
export const MULTIPART_THRESHOLD_BYTES = 100 * 1024 * 1024; // 100 MiB
export const PART_SIZE_BYTES = 10 * 1024 * 1024; // 10 MiB per part
const CONCURRENCY = 3;
const MAX_PART_ATTEMPTS = 3;

type UploadCallbacks = {
  onProgress: (loaded: number, total: number) => void;
  onStatus: (message: string) => void;
};

async function postJson<T>(url: string, body: unknown, signal?: AbortSignal): Promise<T> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
    signal,
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error ?? `Request to ${url} failed`);
  return data as T;
}

function uploadBlobWithProgress(
  url: string,
  headers: Record<string, string>,
  body: Blob,
  onProgress: (loaded: number) => void,
  signal?: AbortSignal,
): Promise<string | null> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(new Error('Upload canceled'));

    const xhr = new XMLHttpRequest();
    const onAbort = () => xhr.abort();
    const cleanup = () => signal?.removeEventListener('abort', onAbort);

    signal?.addEventListener('abort', onAbort, { once: true });
    xhr.open('PUT', url);
    for (const [name, value] of Object.entries(headers)) xhr.setRequestHeader(name, value);
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress(e.loaded);
    };
    xhr.onload = () => {
      cleanup();
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(xhr.getResponseHeader('etag'));
      } else {
        reject(new Error(`Direct upload failed with HTTP ${xhr.status}`));
      }
    };
    xhr.onerror = () => {
      cleanup();
      reject(new Error('Network or CORS error during direct upload'));
    };
    xhr.onabort = () => {
      cleanup();
      reject(new Error('Upload canceled'));
    };
    xhr.send(body);
  });
}

async function uploadSinglePart(
  file: File,
  contentType: string,
  { onProgress, onStatus }: UploadCallbacks,
  signal?: AbortSignal,
) {
  onStatus('Requesting presigned upload URL...');
  const presign = await postJson<{
    key: string;
    filename: string;
    uploadUrl: string;
    headers: Record<string, string>;
  }>('/api/uploads/presign', { filename: file.name, contentType, size: file.size }, signal);

  onStatus('Uploading directly to Neon Object Storage...');
  await uploadBlobWithProgress(
    presign.uploadUrl,
    presign.headers,
    file,
    (loaded) => onProgress(loaded, file.size),
    signal,
  );
  return { key: presign.key, filename: presign.filename };
}

async function uploadMultipart(
  file: File,
  contentType: string,
  { onProgress, onStatus }: UploadCallbacks,
  signal?: AbortSignal,
) {
  onStatus('Starting multipart upload...');
  const { key, filename, uploadId } = await postJson<{
    key: string;
    filename: string;
    uploadId: string;
  }>('/api/uploads/multipart', { action: 'create', filename: file.name, contentType, size: file.size }, signal);

  const totalParts = Math.ceil(file.size / PART_SIZE_BYTES);
  const loadedByPart = new Array<number>(totalParts).fill(0);
  const completed: { partNumber: number; etag: string }[] = [];
  let nextPart = 1;

  const reportProgress = () => {
    const loaded = loadedByPart.reduce((sum, n) => sum + n, 0);
    onProgress(Math.min(loaded, file.size), file.size);
  };

  async function uploadPartWithRetry(partNumber: number) {
    const start = (partNumber - 1) * PART_SIZE_BYTES;
    const chunk = file.slice(start, Math.min(start + PART_SIZE_BYTES, file.size));

    for (let attempt = 1; attempt <= MAX_PART_ATTEMPTS; attempt += 1) {
      if (signal?.aborted) throw new Error('Upload canceled');
      try {
        loadedByPart[partNumber - 1] = 0;
        reportProgress();

        const { uploadUrl } = await postJson<{ uploadUrl: string }>(
          '/api/uploads/multipart',
          { action: 'sign-part', key, uploadId, partNumber },
          signal,
        );
        const etag = await uploadBlobWithProgress(
          uploadUrl,
          {},
          chunk,
          (loaded) => {
            loadedByPart[partNumber - 1] = loaded;
            reportProgress();
          },
          signal,
        );
        if (!etag) {
          throw new Error('Missing ETag header. Run scripts/set-cors.ts to expose ETag in bucket CORS.');
        }
        loadedByPart[partNumber - 1] = chunk.size;
        reportProgress();
        completed.push({ partNumber, etag });
        onStatus(`Uploading parts (${completed.length}/${totalParts})...`);
        return;
      } catch (err) {
        if (signal?.aborted || attempt === MAX_PART_ATTEMPTS) throw err;
        await new Promise((r) => setTimeout(r, 500 * attempt));
      }
    }
  }

  try {
    onStatus(`Uploading ${totalParts} parts to Neon Object Storage...`);
    const workers = Array.from({ length: Math.min(CONCURRENCY, totalParts) }, async () => {
      while (nextPart <= totalParts) {
        const current = nextPart;
        nextPart += 1;
        await uploadPartWithRetry(current);
      }
    });
    await Promise.all(workers);

    onStatus('Completing multipart upload...');
    await postJson('/api/uploads/multipart', { action: 'complete', key, uploadId, parts: completed }, signal);
    return { key, filename };
  } catch (err) {
    // Clean up incomplete parts without passing the aborted signal
    await fetch('/api/uploads/multipart', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ action: 'abort', key, uploadId }),
    }).catch(() => {});
    throw err;
  }
}

export async function uploadFile(file: File, callbacks: UploadCallbacks, signal?: AbortSignal) {
  const contentType = file.type || 'application/octet-stream';
  return file.size > MULTIPART_THRESHOLD_BYTES
    ? uploadMultipart(file, contentType, callbacks, signal)
    : uploadSinglePart(file, contentType, callbacks, signal);
}
```

`lib/upload-client.ts` handles direct browser streaming for both upload strategies:

- **`uploadBlobWithProgress()`:** Streams a `File` slice with `XMLHttpRequest`, reports progress, wires `AbortSignal` to `xhr.abort()`, and returns the `ETag` header needed for multipart completion.
- **`uploadSinglePart()`:** Requests a presigned `PUT` URL from `/api/uploads/presign` and streams the whole file in one request.
- **`uploadMultipart()`:** Splits files over 100 MiB into 10 MiB `file.slice()` chunks, runs up to 3 concurrent workers with 3 retry attempts per part, combines progress across workers, and sends `action: 'abort'` in the `catch` block on cancel or failure.
- **`uploadFile()`:** Picks single `PUT` for files up to `MULTIPART_THRESHOLD_BYTES` (100 MiB) and multipart above.

Now create the client component that drives the drag-and-drop file picker, live progress bar with cancellation, and uploaded file list:

<details>
<summary>View code: components/uploader.tsx (drag-and-drop UI, progress bar, and file list)</summary>

```tsx filename="components/uploader.tsx" showLineNumbers
'use client';

import { useEffect, useRef, useState } from 'react';
import {
  MULTIPART_THRESHOLD_BYTES,
  PART_SIZE_BYTES,
  uploadFile,
} from '@/lib/upload-client';

type UploadRecord = {
  id: string;
  objectKey: string;
  filename: string;
  contentType: string;
  sizeBytes: number;
  createdAt: string;
};

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const units = ['KiB', 'MiB', 'GiB'];
  let value = bytes / 1024;
  let i = 0;
  while (value >= 1024 && i < units.length - 1) {
    value /= 1024;
    i += 1;
  }
  return `${value.toFixed(1)} ${units[i]}`;
}

async function fetchUploads(): Promise<UploadRecord[]> {
  const res = await fetch('/api/uploads');
  const data = await res.json();
  if (!res.ok) throw new Error(data.error ?? 'Failed to load uploads');
  return data.uploads ?? [];
}

export function Uploader() {
  const inputRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [uploads, setUploads] = useState<UploadRecord[]>([]);
  const [loadingList, setLoadingList] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [downloadingKey, setDownloadingKey] = useState<string | null>(null);
  const [progress, setProgress] = useState<{ loaded: number; total: number } | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetchUploads()
      .then((list) => active && setUploads(list))
      .catch((err) => active && setError(err instanceof Error ? err.message : 'Failed to load uploads'))
      .finally(() => active && setLoadingList(false));
    return () => {
      active = false;
    };
  }, []);

  function selectFile(file: File | null) {
    setSelectedFile(file);
    setError(null);
    setStatus(null);
    setProgress(null);
  }

  function clearSelectedFile() {
    selectFile(null);
    if (inputRef.current) inputRef.current.value = '';
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedFile || uploading) return;

    const controller = new AbortController();
    abortRef.current = controller;
    setUploading(true);
    setError(null);
    setProgress({ loaded: 0, total: selectedFile.size });

    try {
      const { key, filename } = await uploadFile(
        selectedFile,
        {
          onProgress: (loaded, total) => setProgress({ loaded, total }),
          onStatus: setStatus,
        },
        controller.signal,
      );

      setStatus('Verifying object and saving metadata...');
      const confirmRes = await fetch('/api/uploads', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ key, filename }),
      });
      const confirmData = await confirmRes.json();
      if (!confirmRes.ok) throw new Error(confirmData.error ?? 'Could not record upload');

      setSelectedFile(null);
      if (inputRef.current) inputRef.current.value = '';
      setUploads(await fetchUploads());
      setProgress(null);
      setStatus(`Uploaded ${confirmData.upload.filename} (${formatBytes(confirmData.upload.sizeBytes)})`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed');
      setStatus(null);
      setProgress(null);
    } finally {
      abortRef.current = null;
      setUploading(false);
    }
  }

  async function handleDownload(key: string) {
    setError(null);
    setDownloadingKey(key);
    try {
      const res = await fetch(`/api/uploads/download?key=${encodeURIComponent(key)}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'Could not create download URL');
      window.location.assign(data.downloadUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Download failed');
    } finally {
      setDownloadingKey(null);
    }
  }

  const percent = progress && progress.total > 0 ? Math.min(100, Math.round((progress.loaded / progress.total) * 100)) : 0;
  const totalBytes = uploads.reduce((sum, item) => sum + item.sizeBytes, 0);
  const willUseMultipart = !!selectedFile && selectedFile.size > MULTIPART_THRESHOLD_BYTES;
  const partCount = selectedFile ? Math.ceil(selectedFile.size / PART_SIZE_BYTES) : 0;

  return (
    <div className="space-y-8">
      <form onSubmit={handleSubmit} className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
        <label
          htmlFor="file-input"
          onDragOver={(e) => {
            e.preventDefault();
            if (!uploading) setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            if (!uploading && e.dataTransfer.files?.[0]) selectFile(e.dataTransfer.files[0]);
          }}
          className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-10 text-center transition ${
            uploading
              ? 'cursor-not-allowed border-zinc-200 bg-zinc-50 opacity-60 dark:border-zinc-800 dark:bg-zinc-950/40'
              : isDragging
                ? 'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/30'
                : 'border-zinc-300 bg-zinc-50/60 hover:border-zinc-400 dark:border-zinc-700 dark:bg-zinc-950/40 dark:hover:border-zinc-600'
          }`}
        >
          <input
            ref={inputRef}
            id="file-input"
            type="file"
            disabled={uploading}
            onChange={(e) => selectFile(e.target.files?.[0] ?? null)}
            className="sr-only"
          />
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5">
              <path d="M12 13v8M4 14.9A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242M8 17l4-4 4 4" />
            </svg>
          </span>
          <p className="mt-3 text-sm font-medium text-zinc-900 dark:text-zinc-100">Drop a file here, or click to browse</p>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">Up to 10 GiB · Presigned PUT under 100 MiB, S3 multipart above</p>
        </label>

        {selectedFile && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-zinc-50 px-4 py-3 dark:border-zinc-800 dark:bg-zinc-950/60">
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-zinc-900 dark:text-zinc-100">{selectedFile.name}</p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                {formatBytes(selectedFile.size)} · {selectedFile.type || 'application/octet-stream'} ·{' '}
                {willUseMultipart ? `Multipart (${partCount} parts)` : 'Single PUT'}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              {uploading ? (
                <button type="button" onClick={() => abortRef.current?.abort()} className="rounded-lg border border-red-300 px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 dark:border-red-900 dark:text-red-300 dark:hover:bg-red-950/50">
                  Cancel
                </button>
              ) : (
                <>
                  <button type="button" onClick={clearSelectedFile} className="rounded-lg border border-zinc-300 px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800">
                    Remove
                  </button>
                  <button type="submit" className="rounded-lg bg-zinc-900 px-4 py-1.5 text-xs font-medium text-white hover:bg-zinc-800 dark:bg-emerald-500 dark:text-zinc-950 dark:hover:bg-emerald-400">
                    Upload file
                  </button>
                </>
              )}
            </div>
          </div>
        )}

        {progress && (
          <div className="space-y-2 rounded-xl border border-zinc-200 bg-zinc-50/70 p-4 dark:border-zinc-800 dark:bg-zinc-950/50">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-zinc-700 dark:text-zinc-300">{status ?? 'Uploading...'}</span>
              <span className="tabular-nums font-semibold text-emerald-600 dark:text-emerald-400">{percent}%</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
              <div className="h-full rounded-full bg-emerald-500 transition-all duration-150" style={{ width: `${percent}%` }} />
            </div>
            <p className="text-xs tabular-nums text-zinc-500 dark:text-zinc-400">
              {formatBytes(progress.loaded)} of {formatBytes(progress.total)}
            </p>
          </div>
        )}

        {status && !progress && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300">
            {status}
          </div>
        )}
        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
            {error}
          </div>
        )}
      </form>

      <section className="space-y-3">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-base font-semibold tracking-tight">Uploaded files</h2>
          {!loadingList && uploads.length > 0 && (
            <span className="rounded-full border border-zinc-200 bg-white px-3 py-1 text-xs font-medium text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
              {uploads.length} {uploads.length === 1 ? 'file' : 'files'} · {formatBytes(totalBytes)}
            </span>
          )}
        </div>

        {loadingList ? (
          <div className="rounded-2xl border border-zinc-200 bg-white p-6 text-sm text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900">
            Loading files...
          </div>
        ) : uploads.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-zinc-300 bg-white/60 px-6 py-10 text-center dark:border-zinc-800 dark:bg-zinc-900/40">
            <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">No files uploaded yet</p>
            <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">Drop a file above to send your first direct upload.</p>
          </div>
        ) : (
          <ul className="divide-y divide-zinc-200 overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm dark:divide-zinc-800 dark:border-zinc-800 dark:bg-zinc-900">
            {uploads.map((item) => (
              <li key={item.id} className="flex items-center justify-between gap-4 px-5 py-4 hover:bg-zinc-50/80 dark:hover:bg-zinc-800/40">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-zinc-900 dark:text-zinc-100">{item.filename}</p>
                  <p className="truncate text-xs text-zinc-500 dark:text-zinc-400">
                    {formatBytes(item.sizeBytes)} · {item.contentType} · {new Date(item.createdAt).toLocaleString()}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={downloadingKey === item.objectKey}
                  onClick={() => void handleDownload(item.objectKey)}
                  className="shrink-0 rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-xs font-medium text-zinc-800 hover:bg-zinc-100 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200 dark:hover:bg-zinc-800"
                >
                  {downloadingKey === item.objectKey ? 'Preparing...' : 'Download'}
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
```

`Uploader` coordinates file selection, upload progress, cancellation, and downloads:

- **Upload mode preview:** Shows whether the file will use `Single PUT` (up to 100 MiB) or `Multipart (N parts)`.
- **`handleSubmit()` and `AbortController`:** Calls `uploadFile()` from `lib/upload-client.ts`, then `POST /api/uploads` to verify the object and refresh the list. **Cancel** aborts the active upload and triggers `AbortMultipartUpload` for multipart uploads.
- **`fetchUploads()` and `handleDownload()`:** Load files on mount and request a presigned `GET` URL when **Download** is clicked.

</details>

Replace `app/page.tsx` with the main uploader page that renders the top navigation bar, signed-in user controls, and `<Uploader />` workspace:

<details>
<summary>View code: app/page.tsx (uploader page and navbar)</summary>

```tsx filename="app/page.tsx" showLineNumbers
import { Suspense } from 'react';
import { connection } from 'next/server';
import { signOut } from '@/app/auth/actions';
import { Uploader } from '@/components/uploader';
import { auth } from '@/lib/auth/server';

async function UploadWorkspace() {
  await connection();
  const { data: session } = await auth.getSession();
  const initial = (session?.user?.name || session?.user?.email || 'U').slice(0, 1).toUpperCase();

  return (
    <div className="min-h-screen bg-zinc-50 font-sans text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
      <nav className="sticky top-0 z-10 border-b border-zinc-200 bg-white/80 backdrop-blur dark:border-zinc-800 dark:bg-zinc-900/80">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-4 px-6 py-3.5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/15 text-xs font-bold text-emerald-600 dark:text-emerald-400">
              U
            </span>
            <span className="text-sm font-semibold tracking-tight">Uploaddeck</span>
            <span className="hidden rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-700 sm:inline-block dark:text-emerald-300">
              Object Storage
            </span>
          </div>

          {session?.user && (
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2 text-xs text-zinc-600 dark:text-zinc-400">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-zinc-200 font-semibold text-zinc-700 dark:bg-zinc-800 dark:text-zinc-200">
                  {initial}
                </span>
                <span className="hidden max-w-[180px] truncate sm:inline">{session.user.email}</span>
              </div>
              <form action={signOut}>
                <button type="submit" className="rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-xs font-medium text-zinc-800 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200 dark:hover:bg-zinc-800">
                  Sign out
                </button>
              </form>
            </div>
          )}
        </div>
      </nav>

      <main className="mx-auto max-w-3xl px-6 py-10">
        <header className="mb-8">
          <h1 className="text-2xl font-semibold tracking-tight">Your files</h1>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            Stream large files straight from your browser to Neon Object Storage while Postgres tracks verified metadata.
          </p>
        </header>
        <Uploader />
      </main>
    </div>
  );
}

export default function Home() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-zinc-50 dark:bg-zinc-950" />}>
      <UploadWorkspace />
    </Suspense>
  );
}
```

</details>

`UploadWorkspace` calls `await connection()` before `auth.getSession()` so Next.js evaluates session cookies at request time (see [`auth.getSession()`](/docs/auth/reference/nextjs-server#auth-getsession)). It renders the signed-in user's avatar initial, email, and `signOut` button in the navbar above `<Uploader />`, wrapped in `<Suspense>`.

## Expose ETag in bucket CORS

Buckets created with `neon.ts` or the Neon CLI allow browser requests by default, so **single-request presigned `PUT` uploads work with no CORS setup**. For **multipart uploads**, the browser must read each part's `ETag` response header to call `CompleteMultipartUpload`, which requires exposing `ETag` in the bucket's CORS rule.

Create `scripts/set-cors.ts` to configure allowed origins and expose `ETag`:

```ts filename="scripts/set-cors.ts" showLineNumbers
import { PutBucketCorsCommand } from '@aws-sdk/client-s3';
import { BUCKET, getS3 } from '../lib/s3';

const origins = (process.env.CORS_ORIGINS ?? 'http://localhost:3000')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

async function main() {
  await getS3().send(
    new PutBucketCorsCommand({
      Bucket: BUCKET,
      CORSConfiguration: {
        CORSRules: [
          {
            AllowedOrigins: origins,
            AllowedMethods: ['GET', 'PUT', 'POST', 'HEAD', 'DELETE'],
            AllowedHeaders: ['*'],
            ExposeHeaders: ['ETag', 'Location'],
            MaxAgeSeconds: 3000,
          },
        ],
      },
    }),
  );
  console.log(`Updated CORS for "${BUCKET}" (${origins.join(', ')}).`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
```

`PutBucketCorsCommand` restricts browser access to `CORS_ORIGINS` (defaulting to `http://localhost:3000` for local testing), caches preflight checks for 50 minutes (`MaxAgeSeconds: 3000`), and sets `ExposeHeaders: ['ETag', 'Location']` so the browser can read each uploaded part's `ETag`.

Apply the CORS rule to your bucket using `.env.local`:

```bash filename="Terminal"
npx tsx --env-file=.env.local scripts/set-cors.ts
```

## Test locally

Run lint and a production build to confirm TypeScript types and the Next.js build pass cleanly:

```bash filename="Terminal"
npm run lint && npm run build
```

Generate two test files so you can test both upload paths (a 10 MiB file for single-request `PUT`, and a 110 MiB file to trigger 11-part multipart upload), then start the dev server:

```bash filename="Terminal"
head -c 10485760 /dev/urandom > /tmp/test-10mb.bin
head -c 115343360 /dev/urandom > /tmp/test-110mb.bin
npm run dev
```

Verify authentication and both upload paths:

1. **Check API protection:** In another terminal, confirm unauthenticated requests to `/api/uploads` return `401`:

   ```bash filename="Terminal"
   curl -s -o /dev/null -w "%{http_code}\n" http://localhost:3000/api/uploads
   ```

2. **Sign in or create an account:** Open [http://localhost:3000](http://localhost:3000). `proxy.ts` redirects you to `/auth/sign-in`. Click **Continue with Google**, or click **Sign up** to create an account with email and password (for example, `alex@example.com`). Once signed in, you'll be redirected to `/`.
3. **Test single-request presigned `PUT` (10 MiB):** Open your browser's **Network** tab, drop `/tmp/test-10mb.bin` onto the upload zone (the preview shows `Single PUT`), and click **Upload file**. The **Network** tab shows three requests:
   - `POST /api/uploads/presign`: returns `201` with `uploadUrl`.
   - `PUT https://br-....storage....aws.neon.tech/uploads/users/...`: streams 10 MiB straight to Object Storage and returns `200`.
   - `POST /api/uploads`: verifies `ContentLength: 10485760` via `HeadObject` and returns `201`.
4. **Test S3 multipart upload (110 MiB):** Drop `/tmp/test-110mb.bin` onto the upload zone (the preview shows `Multipart (11 parts)`) and click **Upload file**. Watch the **Network** tab:
   - `POST /api/uploads/multipart` (`action: "create"`) allocates an `uploadId`.
   - Up to 3 concurrent workers call `action: "sign-part"`, stream 10 MiB slices directly to Object Storage (`PUT ...?partNumber=N&uploadId=...`), and collect each part's `ETag`.
   - `POST /api/uploads/multipart` (`action: "complete"`) assembles the final object, and `POST /api/uploads` verifies `ContentLength: 115343360` via `HeadObject` before saving to Postgres.
   - To test cancellation, start the upload again and click **Cancel** mid-transfer; the client sends `action: "abort"` so incomplete parts are discarded.
5. **Verify download and storage state:** Click **Download** on either file to confirm the presigned `GET` URL saves it with its original filename. You can also inspect both the bucket objects and Postgres rows from your terminal:

   ```bash filename="Terminal"
   neon buckets object list uploads --recursive
   neon psql main -- -c "SELECT user_id, object_key, filename, size_bytes FROM uploads;"
   ```

6. **Verify user isolation (optional):** Click **Sign out**, sign up with a second email address, and confirm the **Uploaded files** list is empty for the second account.

Remove the temporary test files when you're done:

```bash filename="Terminal"
rm /tmp/test-10mb.bin /tmp/test-110mb.bin
```

</Steps>

## Deploy to production

You can deploy this Next.js app to any hosting platform that supports Node.js or serverless Next.js deployments. Because file bytes stream directly from the browser to Object Storage, your Next.js API routes handle only small JSON requests regardless of your host's payload limits.

Before going live on your production branch:

1. **Register your production origin for Managed Better Auth:** Localhost is trusted by default, but production origins must be added to your branch's [trusted domains](/docs/auth/guides/configure-domains) so sign-up and sign-in requests aren't rejected:

   ```bash filename="Terminal"
   neon neon-auth domain add https://app.example.com --branch main
   ```

2. **Review the auth production checklist:** Configure custom SMTP and review security settings in the [Managed Better Auth production checklist](/docs/auth/production-checklist).

For staging or preview environments, run `neon checkout staging --create && neon deploy`. Lakebase Postgres, Object Storage, and Managed Better Auth branch together, giving the new branch its own copy-on-write rows, isolated `uploads` bucket, and branch-scoped auth state. See [Safely test file changes with Neon Object Storage branching](/guides/safe-file-changes-neon-branching) and [Branching authentication](/docs/auth/branching-authentication).

## Production considerations

Before shipping to real users, add the safeguards below.

### Restrict CORS to your app's origin

Before deploying, update the bucket's CORS rule so only your production and staging origins (not `http://localhost:3000` or `*`) can access it. Pass a comma-separated list to the `scripts/set-cors.ts` script you created earlier:

```bash filename="Terminal"
CORS_ORIGINS="https://app.example.com" npx tsx --env-file=.env.local scripts/set-cors.ts
```

This keeps `ExposeHeaders: ['ETag', 'Location']` enabled for multipart uploads while blocking browser requests from untrusted origins.

### Enforce per-user storage quotas

Because every row in `uploads` tracks `user_id` and `size_bytes`, you can enforce per-user storage limits before issuing upload URLs. In `POST /api/uploads/presign` and `POST /api/uploads/multipart` (`action: 'create'`), query `SELECT COALESCE(SUM(size_bytes), 0) AS used FROM uploads WHERE user_id = $1`, add the requested `size`, and reject requests over your quota with `413`.

### Handle abandoned uploads

If a user closes the browser tab after uploading an object (before `POST /api/uploads` runs) or mid-multipart transfer (before `abort` fires), unreferenced objects or incomplete multipart parts can remain in the bucket. Schedule a periodic cleanup job that reconciles bucket keys against the `uploads` table and aborts stale multipart uploads via `ListMultipartUploadsCommand` and `AbortMultipartUploadCommand`. See [Clean up orphaned S3 objects with Neon Object Storage branching](/guides/clean-up-orphaned-s3-objects-neon-branching) for the reconciliation pattern.

### Add pause, resume, and reload recovery with Uppy

Uploaddeck's plain AWS SDK v3 multipart uploader handles concurrent chunking, per-part retries, and cancellation up to 10 GiB with zero extra client libraries. If your app also needs user-controlled pause/resume, recovery after a browser refresh, or imports from Google Drive and Dropbox, pair your signing endpoint with [Resumable uploads with Uppy](/docs/storage/uploads/resumable-uploads) and [Golden Retriever](/docs/storage/uploads/uppy-golden-retriever).

### Share one signing service across apps

If multiple frontends or mobile clients upload to the same bucket, move URL signing out of Next.js into a standalone [Neon Function](/docs/compute/functions/overview) using the [`presigned-uploads`](/functions/templates/presigned-uploads) template (`neon functions new presigned-uploads`). Your Next.js backend authenticates the user and calls the function with `UPLOADS_FUNCTION_TOKEN`, keeping signing logic in one place.

## Resources

- [Neon Object Storage overview](/docs/storage/overview)
- [Presigned URLs and multipart upload in Object Storage](/docs/storage/objects#multipart-upload)
- [Resumable uploads with Uppy](/docs/storage/uploads/resumable-uploads)
- [Managed Better Auth overview](/docs/auth/overview)
- [Use Managed Better Auth with Next.js (API methods)](/docs/auth/quick-start/nextjs-api-only)
- [Managed Better Auth UI components](/docs/auth/reference/ui-components)
- [Managed Better Auth production checklist](/docs/auth/production-checklist)

<NeedHelp/>
