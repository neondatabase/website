---
name: neon-object-storage
description: >-
  Store and serve files on Neon with S3-compatible buckets that branch with
  the database. Use when an app or agent needs somewhere to put uploads,
  images, documents, avatars, or generated files. Triggers include "object
  storage", "bucket", "blob storage", "file storage", "store
  uploads/images/files", "where do I put files", "S3-compatible storage",
  "presigned URL", "private downloads", "serve files", "static assets", "CDN
  in front of object storage", "storage logs", "bucket logs", "Neon Object
  Storage", and "Neon Storage". For "process uploaded files" or "object
  storage trigger", also use neon-functions. Don't use for storage providers
  outside Neon.
metadata:
  parent: neon
  source: https://github.com/neondatabase/agent-skills/tree/main/skills/neon-object-storage
---

**Read the `neon` skill first.** It covers where code runs and how to link a project. If it's missing, ask the user, then run `neon skills -s neon -y`, or read https://neon.com/docs/ai/skills/neon/SKILL.md.

# Neon Object Storage

Neon Object Storage is S3-compatible file storage built into your Neon project. It branches with your database, so a preview branch gets its own copy of the files and the rows that point at them.

## When to Use

Use it for uploads, avatars, documents, and generated files when the app has no object store yet. There's no second account or key, and each branch gets its own copy of the files, so previews can't touch production. Any S3 SDK works. Bundle HTML, JavaScript, and CSS with the app itself.

## Availability

Needs a project in `aws-us-east-2`, `aws-us-east-1`, `aws-eu-central-1`, or `aws-ap-southeast-1`. A project can't change regions.

## Architecture: Where Object Storage Fits

Store each object's key, not its bytes, in the Postgres row that references it. Manage uploads, access control, and delivery in a Neon Function.

- **Direct browser uploads.** In the Function, authorize the upload and generate a key such as `uploads/<verified-user-id>/<uuid>` outside the application's asset paths. Issue a short-lived presigned URL for that key. The browser uploads directly to Object Storage using the upload instructions returned by `files.signedUploadUrl()`. Use a [Function Trigger](#processing-uploaded-files) for follow-up work. If the app has no login, ask the user who may upload before you open uploads to everyone, and limit size and file type.
- **Private files.** Authorize the caller for the requested object. Issue a short-lived presigned URL for a direct download, or stream the object through a Function when the app needs to check access on every request or control response headers.
- **Public assets.** Anyone can read an object in a `public_read` bucket at `${AWS_ENDPOINT_URL_S3}/<bucket>/<object-key>` (see [Environment Variables](#environment-variables)). For frequently requested files, use the production branch's endpoint as the origin for a CDN such as Cloudflare. Read preview assets from their own branch endpoints to keep caches separate.
- **Application pages.** A public bucket can serve a small page, such as Swagger UI, Mastra Studio, or an OAuth verification page, directly at an explicit path such as `/index.html`. Buckets have no website mode (`PutBucketWebsite` returns `501 Not Implemented`), SPA fallback, custom domain, or built-in CDN.

To bundle an app's frontend or stream files through a Function, see `references/static-assets.md` in `neon-functions`.

### Caching public files

Set `Content-Type` and `Cache-Control` on `PutObject`. Give each version a new key so cached files stay valid. For an avatar, upload to `avatars/<user-id>/<uuid>.jpg` and update the key in Postgres. For JS, CSS, and images with a content hash in the filename (e.g. `app.3f9a1c.js`), use `Cache-Control: public, max-age=31536000, immutable`. Give HTML at a stable path such as `index.html` a short `max-age` so browsers and CDNs pick up changes quickly.

### Processing uploaded files

Use a Function Trigger (`type: "storage_object_created"`) to invoke a Neon Function when a new object lands in a bucket. For example, set `prefix: "uploads/"` to process incoming images and write thumbnails under `thumbnails/` so the output doesn't trigger the Function again. Make the handler idempotent because Neon retries failed deliveries. See `references/function-triggers.md` in `neon-functions` for configuration and handler examples.

## Setup

Install `@neon/config` and declare buckets in `neon.ts`, keyed by bucket name:

```typescript
// neon.ts
import { defineConfig } from "@neon/config/v1";

export default defineConfig({
  buckets: {
    images: {}, // private by default: every read and write needs a credential
    "public-assets": { access: "public_read" }, // anyone can read, writes need a credential
  },
});
```

```bash
neon deploy   # add --env <file> if neon.ts reads process.env for Function settings
```

Buckets accept path-style addressing and SigV4 signatures only.

For one-off work, use `neon bucket create|list|delete` and `neon bucket object put|get|list|delete`.

## Environment Variables

Neon injects AWS-standard variables into deployed Functions, and `neon deploy` writes them to your local env file, so S3 SDKs need no credentials in code:

| Variable                | Meaning                                             |
| ----------------------- | --------------------------------------------------- |
| `AWS_ACCESS_KEY_ID`     | S3 Access Key ID (the branch credential's token id) |
| `AWS_SECRET_ACCESS_KEY` | S3 Secret Access Key                                |
| `AWS_ENDPOINT_URL_S3`   | Branch S3 endpoint URL                              |
| `AWS_REGION`            | Region, e.g. `us-east-2`                            |

Credentials work on their branch and its descendants. If the env file already has `AWS_*` keys that aren't Neon's, the pull leaves them alone and skips Object Storage.

## Working with Objects: the Files SDK (Recommended)

The [Files SDK](https://files-sdk.dev) is a small storage API with a `neon` adapter that sets up the S3 client correctly. Install it with the AWS packages the adapter uses:

```bash
npm install files-sdk @aws-sdk/client-s3 @aws-sdk/lib-storage @aws-sdk/s3-presigned-post @aws-sdk/s3-request-presigner
```

The adapter reads the injected `AWS_*` variables, so pass only the bucket name:

```typescript
import { Files } from "files-sdk";
import { neon } from "files-sdk/neon";

const files = new Files({ adapter: neon({ bucket: "images" }) });

// Upload — body may be a Buffer, Uint8Array, Blob, File, ReadableStream, or string
await files.upload("generated/cat.jpg", fileBuffer, { contentType: "image/jpeg" });

// Download
const file = await files.download("generated/cat.jpg");
const bytes = new Uint8Array(await file.arrayBuffer());

// Presigned GET — share without exposing credentials (defaults to a 1h expiry)
const url = await files.url("generated/cat.jpg", { expiresIn: 3600 });

// Plus: files.exists(), files.list({ prefix }), files.copy(), files.delete(), files.signedUploadUrl()
```

## Working with Objects: the AWS S3 Client (Alternative)

If the app already uses the AWS SDK, keep it. It reads the same variables, and the only setting it needs is `forcePathStyle`:

```typescript
import { S3Client } from "@aws-sdk/client-s3";

const s3 = new S3Client({
  forcePathStyle: true, // required: Neon uses path-style addressing
});
```

If a request fails, see [troubleshooting](https://neon.com/docs/storage/troubleshooting.md) and the [supported S3 operations](https://neon.com/docs/storage/s3-compatibility.md).

## Logs

```bash
neon logs query --branch <deployed-branch> --source storage --since 1h
```

More in the `neon` skill's Observability section.

## Neon Documentation

Check the current docs before you rely on an API, limit, or price: `neon docs "<terms>"` or `search_docs` on the Neon MCP server finds the page, and adding `.md` to its URL returns markdown.
