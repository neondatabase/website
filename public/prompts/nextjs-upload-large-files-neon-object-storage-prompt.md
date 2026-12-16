I want to add authenticated, direct-to-Neon Object Storage file uploads to my Next.js App Router app using presigned `PUT` URLs and S3 multipart uploads (up to 10 GiB with plain AWS SDK v3) so large files bypass server-side upload limits, while gating uploads with Managed Better Auth and storing verified file metadata in Lakebase Postgres.

Use this guide and these docs as a reference:
- https://neon.com/guides/nextjs-upload-large-files-neon-object-storage
- https://neon.com/docs/storage/objects#multipart-upload
- https://neon.com/docs/auth/overview

Before writing code:

1. Inspect my existing Next.js project (`package.json`, `next.config.*`, `app/` vs `src/app/`, any database client, auth setup, or upload code, and which env file exists) so you match its structure and conventions.

2. Check that the Neon CLI is installed and authenticated with `neon me`. If it isn't, run `npm i -g neon@latest` and `neon login`, and pause if it opens a browser sign-in.

3. In the project root, install the Neon agent skills this needs with `neon skills -y -s neon -s neon-postgres -s neon-object-storage -s neon-auth`. Read the installed `SKILL.md` files before writing code (if the install fails, read them from https://neon.com/docs/ai/skills instead).

4. Ask me what I want to build, and whether I want to:
   - follow the Uploaddeck example in the guide closely,
   - adapt it into my existing Next.js app and schema, or
   - customize it for a different upload workflow using the same Neon Object Storage and Managed Better Auth patterns.

5. Ask only the questions you need to understand my requirements, one question at a time. For example:
   - Do I want both upload paths or only one? The guide's client uses a single `PUT` up to 100 MiB and switches to multipart above that; the server caps a single `PUT` at 5 GiB and multipart at 10 GiB.
   - What bucket name should I use? The guide uses `uploads`.
   - Do I want the guide's sign-in UI (Google via dev shared keys, plus email/password), or pre-built Better Auth components?
   - Should we link an existing Neon project or create a new one in an Object Storage region (`aws-us-east-1`, `aws-us-east-2`, `aws-eu-central-1`, or `aws-ap-southeast-1`)?

6. Propose a concise implementation plan explaining which parts of the guide you are reusing and which parts you are adapting, and wait for my confirmation before making significant changes.

Then build:

- Follow the guide's structure and code, adapting paths, dependencies, and styling to my project. It contains every file, snippet, and SQL statement you need.
- Where the guide is written for a person at a terminal, do the equivalent non-interactively:
  - Create or link the project with `neon init -y --no-agent-setup --services object-storage,auth`, passing `--project-id` or `--org-id`, `--project-name`, and `--region-id`.
  - Confirm `neon.ts` declares `auth: true` and the private bucket, and add `NEON_AUTH_COOKIE_SECRET` (`openssl rand -base64 32`) to whichever env file the CLI wrote, if missing.
  - Prepare the `uploads` table and index SQL from the guide, run `neon config plan --env <env-file>`, and show me the plan, the SQL, and the target branch. Wait for approval before `neon deploy --env <env-file>` and before applying the SQL with `neon psql <branch>`.

Constraints:

- Never route file bytes through Route Handlers or Server Actions; the browser talks to Object Storage directly.
- Enforce auth session and per-user ownership (object key prefix and database row) on presign, multipart, list, confirm, and download routes.
- Keep `requestChecksumCalculation: 'WHEN_REQUIRED'` and `forcePathStyle: true` on `S3Client`, or browser presigned `PUT` and `UploadPart` requests fail signature validation.
- Wrap Server Components that read the session in `<Suspense>`, as the guide's page does, so the page streams while the session loads.
- Keep the code clean against Next.js ESLint rules

After implementation, prove it works and report back:

- `npm run lint && npm run build` pass cleanly.
- If multipart is enabled, run `scripts/set-cors.ts` so the bucket exposes `ETag` locally.
- Exercise the flow yourself instead of asking me to click through it. If you have browser access, use it to sign up, run both upload paths, download a file, and check the second account. Otherwise drive the API with `curl` and cookie jars. Either way, confirm: an unauthenticated `GET /api/uploads` returns `401`; each enabled path (presign, `PUT`, confirm; or multipart create, sign-part, `PUT`, complete, confirm) leaves a verified row; list and download work; a second account sees none of the first account's files and gets `404` for that key; confirming a key never uploaded returns `404`; `abort` discards an in-progress upload.
- Check the stored objects and rows with `neon buckets object list <bucket> --recursive` and `neon psql <branch>`.
- Report what changed, the output proving each check, anything that failed, and the production steps that remain (`neon neon-auth domain add` for the production origin, then `scripts/set-cors.ts` with `CORS_ORIGINS` set to it).

When you need to inspect or query my database, use `neon psql` and pass the correct branch name; run `neon branches list` or ask me if you're not sure which branch to target. Never run destructive commands against my database or storage (`DELETE`, `UPDATE`, `DROP`, `TRUNCATE`, deleting objects, and similar) without showing me the exact command first and getting my explicit approval. If `neon deploy` stops and asks for `--allow-protected`, `--update-existing`, or `-y`, show me the changes it printed and ask me before re-running with any of them.

Never print connection strings or other secrets back to me. If the guide and my repo state ever disagree, trust the guide and tell me what you changed.
