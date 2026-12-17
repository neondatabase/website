---
title: Authorize user access to files
subtitle: Patterns for letting signed-in users upload, view, share, and delete files in Object Storage
summary: >-
  Neon Object Storage credentials are branch-wide app keys, so your server decides which
  files each user can touch. Store one Postgres row per file, check the session, and hand
  the browser a short-lived presigned URL for that one key. Covers private files, files
  published after a check, team-shared files, public assets, trigger processing, deletes,
  and a security checklist, with Neon Auth and Next.js examples.
enableTableOfContents: true
updatedOn: '2026-12-17T14:08:42.150Z'
---

A Neon Object Storage [credential](/docs/storage/authentication) can read or write every object in every bucket on its branch. There are no per-user storage policies, and a credential can't be limited to one bucket or key prefix. Anyone who copied one from a browser could read or delete every user's files, so the browser never gets a credential. Your server checks who's signed in, checks a Postgres row that records who owns each file, and returns a presigned URL that works for one key, for a few minutes.

This page shows that pattern and five common variations. The examples use [Neon Auth](/docs/auth/overview) with Next.js route handlers, but the pattern works with any auth provider and framework: anywhere you can read the user ID on the server.

## How it fits together

1. The browser asks your server to upload a file.
2. Your server reads the session, inserts a `files` row with the user's ID, and derives the object key from the row ID.
3. Your server returns a presigned POST for that exact key, with size and type limits.
4. The browser uploads directly to Neon. The file never passes through your server.
5. To view the file, the browser requests a route on your server. The server checks the row against the session and redirects to a short-lived presigned GET URL.

The `files` row, not the bucket, is the source of truth for access. The bucket only holds bytes.

## Choose a pattern

| Pattern                                                   | Who can read                            | Bucket        | Use it for                                |
| --------------------------------------------------------- | --------------------------------------- | ------------- | ----------------------------------------- |
| [Private files](#private-files)                           | The owner                               | `private`     | Documents, receipts, exports              |
| [Published after a check](#files-published-after-a-check) | The owner, then everyone                | `private`     | User posts, listings, moderated photos    |
| [Shared with a team](#files-shared-with-a-team)           | Members of a workspace                  | `private`     | Team attachments, shared drives           |
| [Public assets](#public-assets)                           | Anyone with the URL                     | `public_read` | Avatars, product images, open content     |
| [Processed by a trigger](#process-uploads-with-a-trigger) | Depends on the pattern you pair it with | `private`     | Thumbnails, scanning, extracting metadata |

## Before you begin

- A [bucket](/docs/storage/buckets) and a credential with both the `storage:read` and `storage:write` scopes on your server. `storage:write` doesn't include read, so a write-only credential can upload but can't sign download URLs.
- [Neon Auth set up for Next.js](/docs/auth/quick-start/nextjs-api-only), with an `auth` instance from `createNeonAuth()`.
- These packages:

  ```bash
  npm install @aws-sdk/client-s3 @aws-sdk/s3-presigned-post @aws-sdk/s3-request-presigner @neondatabase/serverless
  ```

## Shared setup

Every pattern uses the same table, S3 client, and helpers.

### The files table

```sql
CREATE TABLE files (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id    text NOT NULL,            -- neon_auth.user.id
  object_key  text NOT NULL UNIQUE,
  content_type text NOT NULL,
  status      text NOT NULL DEFAULT 'pending',  -- pending, ready, published, rejected
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX files_owner_id_idx ON files (owner_id);
```

The `pending` status matters: a row exists before the upload finishes, and some uploads never finish. Treat `pending` rows as not yet visible, and clean up old ones (see [Clean up](#clean-up-abandoned-uploads)).

### The S3 client and helpers

```typescript filename="lib/storage.ts" shouldWrap
import { DeleteObjectsCommand, GetObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { createPresignedPost } from '@aws-sdk/s3-presigned-post';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

export const BUCKET = 'uploads';
const MAX_BYTES = 10 * 1024 * 1024; // 10 MiB

const s3 = new S3Client({
  region: process.env.AWS_REGION,
  endpoint: process.env.AWS_ENDPOINT_URL_S3,
  forcePathStyle: true, // Neon uses path-style addressing only
  requestChecksumCalculation: 'WHEN_REQUIRED',
});

// The key comes from the row ID, never from the file name the user sent.
export const keyFor = (fileId: string) => `files/${fileId}`;

// A browser upload for one exact key, with size and type checked by Neon.
export function presignUpload(key: string, contentType: string) {
  return createPresignedPost(s3, {
    Bucket: BUCKET,
    Key: key,
    Fields: { 'Content-Type': contentType },
    Conditions: [
      ['content-length-range', 1, MAX_BYTES],
      ['eq', '$Content-Type', contentType],
    ],
    Expires: 120, // seconds
  });
}

export function presignDownload(key: string) {
  return getSignedUrl(s3, new GetObjectCommand({ Bucket: BUCKET, Key: key }), {
    expiresIn: 600,
  });
}

export async function deleteObjects(keys: string[]) {
  if (!keys.length) return;
  await s3.send(
    new DeleteObjectsCommand({
      Bucket: BUCKET,
      Delete: { Objects: keys.map((Key) => ({ Key })), Quiet: true },
    })
  );
}
```

The AWS SDK reads `AWS_ACCESS_KEY_ID` and `AWS_SECRET_ACCESS_KEY` from the environment. `neon env pull` writes all four variables. See [Mapping to your S3 SDK](/docs/storage/authentication#mapping-to-your-s3-sdk).

Neon enforces the POST policy conditions: a file over the size limit returns `400` and a different `Content-Type` returns `403`, and neither is stored. See [Size and type enforcement with POST policies](/docs/storage/uploads/uppy-s3-multipart#size-and-type-enforcement-with-post-policies).

### Read the user on the server

```typescript filename="lib/viewer.ts"
import { auth } from '@/lib/auth/server';

export async function getUserId(): Promise<string | null> {
  const { data: session } = await auth.getSession();
  return session?.user?.id ?? null;
}

export const unauthorized = () => Response.json({ error: 'Please sign in.' }, { status: 401 });
```

See [`auth.getSession()`](/docs/auth/reference/nextjs-server#auth-getsession). With another auth provider, return the user ID from its server session instead.

## Private files

Only the owner can upload, view, or delete the file.

### Upload

```typescript filename="app/api/files/route.ts" shouldWrap
import { neon } from '@neondatabase/serverless';
import { keyFor, presignUpload } from '@/lib/storage';
import { getUserId, unauthorized } from '@/lib/viewer';

const sql = neon(process.env.DATABASE_URL!);
const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'application/pdf'];

export async function POST(req: Request) {
  const userId = await getUserId();
  if (!userId) return unauthorized();
  const { contentType } = await req.json();
  if (!ALLOWED_TYPES.includes(contentType)) {
    return Response.json({ error: 'Unsupported file type.' }, { status: 400 });
  }

  const id = crypto.randomUUID();
  const key = keyFor(id);
  await sql`
    INSERT INTO files (id, owner_id, object_key, content_type)
    VALUES (${id}, ${userId}, ${key}, ${contentType})`;

  const { url, fields } = await presignUpload(key, contentType);
  return Response.json({ id, url, fields });
}
```

The browser sends the file as a `multipart/form-data` POST to `url`, with every entry in `fields` first and the file last:

```typescript filename="upload.ts"
const res = await fetch('/api/files', {
  method: 'POST',
  body: JSON.stringify({ contentType: file.type }),
});
const { id, url, fields } = await res.json();

const form = new FormData();
for (const [name, value] of Object.entries(fields)) form.append(name, value as string);
form.append('file', file);
await fetch(url, { method: 'POST', body: form });

await fetch(`/api/files/${id}/complete`, { method: 'POST' });
```

The last call tells your server the upload finished. The `complete` route checks ownership, confirms the object exists with `HeadObject`, and sets `status = 'ready'` where the row is still `pending`.

If a Function processes uploads, let its trigger set the status instead and drop the `complete` call (see [Process uploads with a trigger](#process-uploads-with-a-trigger)). Don't use both: the trigger often runs before the browser's call arrives, so `complete` finds no pending row.

The presigned POST can be used more than once until it expires. For private files that's harmless, since only the owner can replace their own file. When a file must pass a check before others see it, serve a copy instead, as in [Process uploads with a trigger](#process-uploads-with-a-trigger).

### View

Serve files through a route that checks the row, then redirects to a presigned URL. Links in your pages point at this route, never at the bucket.

```typescript filename="app/api/files/[id]/route.ts" shouldWrap
import { neon } from '@neondatabase/serverless';
import { deleteObjects, presignDownload } from '@/lib/storage';
import { getUserId, unauthorized } from '@/lib/viewer';

const sql = neon(process.env.DATABASE_URL!);
type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Ctx) {
  const userId = await getUserId();
  if (!userId) return unauthorized();
  const { id } = await params;
  const [file] = await sql`
    SELECT object_key FROM files
    WHERE id = ${id} AND owner_id = ${userId} AND status = 'ready'`;
  if (!file) return new Response('Not found', { status: 404 });

  return new Response(null, {
    status: 302,
    headers: {
      Location: await presignDownload(file.object_key),
      'Cache-Control': 'private, no-store',
    },
  });
}
```

Return `404` both when the file doesn't exist and when it belongs to someone else, so the route doesn't reveal which IDs are real. Validate that `id` is a UUID before the query, or Postgres returns an error for malformed input.

### Delete

Delete the row and the object together. Delete the row first, so a failed object delete leaves an orphaned object rather than a row pointing at nothing.

```typescript filename="app/api/files/[id]/route.ts"
export async function DELETE(_req: Request, { params }: Ctx) {
  const userId = await getUserId();
  if (!userId) return unauthorized();
  const { id } = await params;
  const rows = await sql`
    DELETE FROM files WHERE id = ${id} AND owner_id = ${userId}
    RETURNING object_key`;
  if (!rows.length) return new Response('Not found', { status: 404 });

  await deleteObjects(rows.map((r) => r.object_key));
  return new Response(null, { status: 204 });
}
```

If you store derived objects such as thumbnails, record their keys on the row and delete them in the same call.

## Files published after a check

The owner uploads a file, something checks it (a moderation model, a virus scan, a human reviewer), and only then can everyone see it. The owner can see their own file while it's pending.

Do the check in an upload trigger, and have it set `status = 'published'` instead of `ready` when the file passes. The trigger also moves the file to a key the browser can't write, so the published file is the one that was checked. See [Process uploads with a trigger](#process-uploads-with-a-trigger).

Change the visibility rule in the view route:

```sql
SELECT object_key, status FROM files
WHERE id = ${id}
  AND (status = 'published' OR owner_id = ${userId})
```

Signed-out visitors are allowed on this route. Skip the `unauthorized()` check and pass `userId` as `null`, so they only see published files.

Published files can be cached. Let your CDN cache the redirect for less time than the presigned URL lasts, and keep everything else private:

```typescript
'Cache-Control': file.status === 'published'
  ? 'public, max-age=300, s-maxage=300'  // URL lasts 600 s
  : 'private, no-store',
```

This keeps a popular file from costing a function call and a signing call per view.

## Files shared with a team

Members of a workspace can read each other's files. Add a `workspace_id` column to `files` and check membership instead of ownership:

```sql
SELECT f.object_key FROM files f
JOIN workspace_members m ON m.workspace_id = f.workspace_id
WHERE f.id = ${id} AND m.user_id = ${userId} AND f.status = 'ready'
```

Decide separately who can upload and who can delete. A common rule is that any member can upload, and only the uploader or a workspace admin can delete.

If you use the Neon Auth [Organization plugin](/docs/auth/guides/plugins/organization) for workspaces, check membership against your organization data on the server, the same way, before you sign a URL. Don't trust a workspace ID the browser sends without checking it.

## Public assets

For files anyone can see, such as avatars or product images, use a [`public_read` bucket](/docs/storage/buckets#access-levels). Reads need no credential and no route on your server:

```text
https://<branch-id>.storage.c-<N>.us-east-2.aws.neon.tech/avatars/<object-key>
```

Uploads still go through your server. Use the same upload route, and check that the user may change the asset, for example that the avatar belongs to their profile. Every object in a `public_read` bucket is readable by anyone who knows the key, so keep private files in a separate, private bucket.

When a user replaces a public asset, upload it under a new key and update the row, rather than overwriting the old key. Browsers and CDNs that cached the old URL then can't show stale content under a URL you still use.

## Process uploads with a trigger

An [object-created trigger](/docs/compute/functions/triggers/object-storage) calls a Neon Function after each upload. Use it to make thumbnails, check content, or mark a file `ready` without trusting a call from the browser.

A presigned POST can be used again until it expires. So a user could upload a file that passes your check, then use the same POST to replace it with one that wouldn't. To prevent that, the function checks the upload, copies it to a key the browser can't write (`checked/<id>`), points the row at the copy, and deletes the upload. Your app only ever serves the checked copy.

```typescript filename="functions/process.ts" shouldWrap
import { CopyObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { neon } from '@neondatabase/serverless';
import { Hono } from 'hono';
import { BUCKET, deleteObjects } from '../lib/storage';

const sql = neon(process.env.DATABASE_URL!);
const s3 = new S3Client({ forcePathStyle: true });
const app = new Hono();

app.post('/', async (c) => {
  if (!c.req.header('x-neon-trigger-invocation-id')) return c.json({ error: 'not a trigger' }, 401);
  const { data } = await c.req.json<{ data: { object_key: string } }>();

  // Only handle uploads your app creates. This also skips the function's own checked/ copies.
  const match = /^files\/([0-9a-f-]{36})$/.exec(data.object_key);
  if (!match) return c.json({ ignored: true });

  const [file] = await sql`SELECT id, status FROM files WHERE id = ${match[1]}`;
  if (!file || file.status !== 'pending') {
    // No row: the user deleted the file before the upload finished.
    // Not pending: a second upload with the same presigned POST, after the first was checked.
    await deleteObjects([data.object_key]);
    return c.json({ deleted: true });
  }

  // ...check or transform the file here. On failure, set status = 'rejected' and delete it...

  const checkedKey = `checked/${file.id}`;
  await s3.send(new CopyObjectCommand({
    Bucket: BUCKET,
    CopySource: `${BUCKET}/${data.object_key}`,
    Key: checkedKey,
  }));
  await sql`
    UPDATE files SET status = 'ready', object_key = ${checkedKey}
    WHERE id = ${file.id} AND status = 'pending'`;
  await deleteObjects([data.object_key]);
  return c.json({ ok: true });
});

export default app;
```

Neon injects `DATABASE_URL` and the storage variables into the function, so the clients need no other setup. See [Environment variables](/docs/compute/functions/environment-variables).

The cases the function handles:

- **The key doesn't match your scheme.** Ignore it, so manual uploads, other tools, and the function's own copies don't loop through it.
- **No row for the key.** The user deleted the file before the upload finished. Delete the object.
- **The row isn't pending.** Someone reused the presigned POST after the first upload was checked. Delete the new object. The checked copy is unaffected. Keep the POST expiry short anyway (the example uses 120 seconds).
- **The same event arrives twice.** Triggers can redeliver an event. The second delivery finds the upload already deleted and the row already `ready`, so it changes nothing. Keep handlers [idempotent](/docs/compute/functions/triggers/object-storage#write-a-handler-for-the-upload-event).

On a child branch, an inherited trigger is disabled until you enable it there. If uploads on a preview branch never get processed, enable the trigger on that branch. See [Triggers and branching](/docs/compute/functions/triggers/overview#triggers-and-branching).

## Clean up abandoned uploads

Rows stay `pending` when a user closes the tab mid-upload or the upload fails a POST policy check. Run a [scheduled trigger](/docs/compute/functions/triggers/schedule) that deletes old pending rows and their objects:

```sql
DELETE FROM files
WHERE status = 'pending' AND created_at < now() - interval '1 day'
RETURNING object_key;
```

Pass the returned keys to `deleteObjects()` to remove any objects that were uploaded.

## Security checklist

- **Keep credentials on the server.** A Neon credential in the browser grants every object on the branch. [Browser-side signing](/docs/storage/uploads/uppy-browser-signing) is only for users you'd trust with all of it.
- **Derive keys on the server.** Build the key from the row ID. Never put a user-supplied file name or path in the key.
- **Check on every request.** Check ownership or membership on upload, view, and delete, not only when you render the page.
- **Keep presigned URLs short-lived.** Minutes, not days. A presigned URL works until it expires, even after you delete the row.
- **Limit size and type in the POST policy.** Checking `file.type` in the browser isn't enough.
- **Rate-limit uploads per user.** Store counters in Postgres, not in memory, since serverless functions run on many instances.
- **Keep public and private files in separate buckets.**

## Related

- [Object storage authentication](/docs/storage/authentication)
- [Presigned URLs](/docs/storage/objects#presigned-urls)
- [Resumable uploads with Uppy and a signing endpoint](/docs/storage/uploads/uppy-s3-multipart)
- [Trigger on an object upload](/docs/compute/functions/triggers/object-storage)
- [Neon Auth for Next.js server](/docs/auth/reference/nextjs-server)

<NeedHelp/>
