I want to add authenticated, direct-to-Neon Object Storage file uploads to my Next.js App Router app using presigned `PUT` URLs and S3 multipart uploads (up to 10 GiB with plain AWS SDK v3) so large files bypass server-side upload limits, while gating uploads with Managed Better Auth and storing verified file metadata in Lakebase Postgres.

Use this guide and these docs as a reference:
- https://neon.com/guides/nextjs-upload-large-files-neon-object-storage
- https://neon.com/docs/storage/overview
- https://neon.com/docs/storage/objects#multipart-upload
- https://neon.com/docs/storage/s3-compatibility
- https://neon.com/docs/auth/overview
- https://neon.com/docs/auth/quick-start/nextjs-api-only
- https://neon.com/docs/auth/reference/nextjs-server

Before writing code:

1. Inspect my existing Next.js project (`package.json`, `next.config.*`, `app/` vs `src/app/`, any existing database client, auth setup, or upload/storage code, and whether `.env` or `.env.local` already exists) so you match my repo's structure and styling conventions.

2. Check if the Neon CLI is installed and authenticated by running `neon me`. If it isn't, install it with `npm i -g neon@latest` if needed and run `neon login`; if it opens a browser sign-in, pause and tell me to finish it there before continuing.

3. In the project root, install the Neon agent skills this needs with `neon skills -y -s neon -s neon-postgres -s neon-object-storage -s neon-auth`. Read the installed `SKILL.md` files before writing code (if the install fails, read them from https://neon.com/docs/ai/skills instead).

4. Ask me what I want to build, and whether I want to:
   - follow the Uploaddeck example in the guide closely,
   - adapt it into my existing Next.js app and schema, or
   - customize it for a different upload workflow using the same Neon Object Storage and Managed Better Auth patterns.

5. Ask only the questions you need to understand my requirements, one question at a time. For example:
   - Do I want both single-request presigned `PUT` (up to 100 MiB) and S3 multipart upload (over 100 MiB, up to 10 GiB), or only one of them?
   - What bucket name (default `uploads`) and maximum file size (default 10 GiB for multipart / 5 GiB for single `PUT`) should I enforce?
   - Do I want the guide's Google (via Managed Better Auth's dev shared keys) and email/password auth form, or pre-built Better Auth UI components?
   - Should we link an existing Neon project or create a new one in an Object Storage region (`aws-us-east-1`, `aws-us-east-2`, `aws-eu-central-1`, or `aws-ap-southeast-1`)?

6. Propose a concise implementation plan explaining which parts of the guide you are reusing and which parts you are adapting, and wait for my confirmation before making significant changes.

Then build:

- **Neon project, `neon.ts`, and schema:** Link or create the project non-interactively with `neon init -y --no-agent-setup --services object-storage,auth` (passing `--project-id` or `--org-id`, `--project-name`, and `--region-id`). Ensure `neon.ts` declares `auth: true` and the private bucket (`access: "private"`). Check which env file the CLI wrote (`.env.local`, or `.env` if one already existed) and append a generated `NEON_AUTH_COOKIE_SECRET` (`openssl rand -base64 32`) if missing. Prepare the `uploads` table SQL (`id`, `user_id` referencing `neon_auth."user"(id) ON DELETE CASCADE`, unique `object_key`, `filename`, `content_type`, `size_bytes`, `created_at`, plus an index on `(user_id, created_at DESC)`). Run `neon config plan --env <env-file>`, show me what it will create along with the SQL and target branch, and wait for my approval before running `neon deploy --env <env-file>` and applying the SQL via `neon psql <branch>`.
- **Database and S3 clients:** `lib/db.ts` exporting a module-scope `pg` `Pool` (`max: 5` with an `error` listener), and `lib/s3.ts` exporting a lazy `S3Client` configured with `forcePathStyle: true` and `requestChecksumCalculation: 'WHEN_REQUIRED'`, size limit constants (`MAX_SINGLE_PUT_BYTES`, `MAX_FILE_BYTES`), and `safeFilename`, `isValidObjectKey`, and `isS3NotFound` helpers.
- **Managed Better Auth (`@neon/auth`):** `lib/auth/server.ts` (`createNeonAuth`), `lib/auth/client.ts` (`createAuthClient` from `@neon/auth/next`), `app/api/auth/[...path]/route.ts` (`auth.handler()`), `proxy.ts` (`auth.middleware({ loginUrl: '/auth/sign-in' })` excluding `api/uploads` so upload routes return `401` JSON), Server Actions in `app/auth/actions.ts`, and sign-in/sign-up pages with both **Continue with Google** (works out of the box in development via shared keys) and email/password forms.
- **Upload Route Handlers:**
  - `POST /api/uploads/presign`: checks `auth.getSession()` (`401` if unauthenticated), validates `filename`, `contentType`, and `size` (`413` above `MAX_SINGLE_PUT_BYTES`), scopes keys to `users/${session.user.id}/${randomUUID()}-${cleaned}`, and returns a short-lived presigned `PutObjectCommand` URL signed with `signableHeaders: new Set(['content-type'])`.
  - `POST /api/uploads/multipart` (when multipart is enabled): handles `create` (`CreateMultipartUploadCommand`, validating up to `MAX_FILE_BYTES`), `sign-part` (`UploadPartCommand` presigned URL for parts `1..10000`), `complete` (`CompleteMultipartUploadCommand` with parts sorted by `PartNumber`), and `abort` (`AbortMultipartUploadCommand`), verifying `users/${session.user.id}/` prefix ownership (`403` otherwise) on `sign-part`, `complete`, and `abort`.
  - `GET` and `POST /api/uploads`: `GET` returns the signed-in user's uploads; `POST` checks key prefix ownership (`403` otherwise), verifies real `ContentLength` and `ContentType` with `HeadObjectCommand` (for both single-`PUT` and completed multipart uploads), deletes and rejects empty (`400`) or oversized (`413`) objects, and upserts verified metadata in Postgres.
  - `GET /api/uploads/download`: verifies session and ownership in Postgres (`WHERE object_key = $1 AND user_id = $2`, `404` if missing) and returns a presigned `GetObjectCommand` URL with `ResponseContentDisposition` set to the original filename.
- **Bucket CORS script (`scripts/set-cors.ts`):** Uses `PutBucketCorsCommand` with `CORS_ORIGINS` (defaulting to `http://localhost:3000`) and `ExposeHeaders: ['ETag', 'Location']` so browser multipart uploads can read each part's `ETag`.
- **Uploader client & UI:** `lib/upload-client.ts` streaming `File`/`Blob` slices via `XMLHttpRequest` (`xhr.send(body)`, `xhr.upload.onprogress`, `AbortSignal` support), switching automatically from single `PUT` (`<= 100 MiB`) to concurrent 10 MiB multipart chunks with per-part retries and `abort` cleanup (`> 100 MiB`). Mount a `'use client'` drag-and-drop `components/uploader.tsx` (with upload mode preview, live progress, cancel button, and file list) on `app/page.tsx` inside a `<Suspense>`-wrapped Server Component.

Constraints:

- Never route file bytes through Next.js Route Handlers or Server Actions for direct uploads.
- Keep `requestChecksumCalculation: 'WHEN_REQUIRED'` and `forcePathStyle: true` on `S3Client` so browser presigned `PUT` and `UploadPart` requests pass signature validation.
- Always enforce `auth.getSession()` and per-user key/row ownership checks on presign, multipart, list, confirm, and download routes.
- Wrap Server Components that call `auth.getSession()` in `<Suspense>` rather than exporting `dynamic = 'force-dynamic'`, and call `await connection()` from `next/server` before `auth.getSession()` in pages and Route Handlers so `next build` does not log prerender errors from `cookies()`.
- Keep the code clean against Next.js ESLint rules (avoid synchronous `setState` directly inside `useEffect`).

After implementation, prove it works and report back:

- Run `npm run lint && npm run build` and fix any TypeScript, ESLint, or build issues.
- If multipart upload is enabled, run `npx tsx --env-file=.env.local scripts/set-cors.ts` so the bucket exposes `ETag` to `http://localhost:3000`.
- Start the Next.js app locally and verify the flow end-to-end:
  - Confirm an unauthenticated `GET /api/uploads` returns `401`.
  - Sign up two test users via `/api/auth/sign-up/email` (with `Origin: http://localhost:3000` and separate cookie jars).
  - As User 1, verify single-request upload (`POST /api/uploads/presign` -> `PUT` -> `POST /api/uploads`), list with `GET /api/uploads`, and fetch a download URL with `GET /api/uploads/download`.
  - If multipart upload is enabled, also verify multipart (`create` -> `sign-part` -> `PUT` part reading `ETag` -> `complete` -> `POST /api/uploads`) and confirm `abort` works on an initiated upload.
  - As User 2, confirm `GET /api/uploads` doesn't include User 1's file and `GET /api/uploads/download` for User 1's key returns `404`.
  - Confirm that calling `POST /api/uploads` for a key that was never uploaded returns `404`.
  - Verify stored objects and rows with `neon buckets object list <bucket> --recursive` and `neon psql <branch>`.
- Report what changed, the verification output proving the checks above, anything that failed, and brief next steps for production (`neon credentials create`, `neon neon-auth domain add`, and running `scripts/set-cors.ts` with `CORS_ORIGINS` set to the production origin).

When you need to inspect or query my database, use `neon psql` and pass the correct branch name; run `neon branches list` or ask me if you're not sure which branch to target. Never run destructive commands against my database or storage (`DELETE`, `UPDATE`, `DROP`, `TRUNCATE`, deleting objects, and similar) without showing me the exact command first and getting my explicit approval. If `neon deploy` stops and asks for `--allow-protected`, `--update-existing`, or `-y`, show me the changes it printed and ask me before re-running with any of them.

Never print connection strings or other secrets back to me. If the guide and my repo state ever disagree, trust the guide and tell me what you changed.
