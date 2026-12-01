---
title: S3 compatibility
subtitle: Which S3 operations Neon Object Storage supports
summary: >-
  Neon Object Storage implements core S3 operations. It is compatible with the AWS SDK
  for JavaScript, boto3, and the AWS CLI. Not all S3 operations are supported.
  This page lists what works, what returns 501, and known limitations.
enableTableOfContents: true
redirectFrom:
  - /docs/storage/s3-api
updatedOn: '2026-11-30T12:59:23.642Z'
---

Neon Object Storage is compatible with the S3 API for core operations. It works with the AWS SDK for JavaScript (`@aws-sdk/client-s3`), boto3, the AWS CLI, and other S3-compatible tools. Not all S3 API operations are available.

<Admonition type="note">
Configure your S3 client with `forcePathStyle: true` (JavaScript) or `endpoint_url` (Python/CLI). Neon Object Storage uses path-style addressing only. See [Get started](/docs/storage/get-started) for setup details.
</Admonition>

## Supported operations

### Buckets

| Operation                                                                   | Notes                                                            |
| --------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| `ListBuckets`                                                               | Lists all buckets on the current branch                          |
| `CreateBucket`                                                              | Creates a bucket on the current branch                           |
| `HeadBucket`                                                                | Checks if a bucket exists                                        |
| `DeleteBucket`                                                              | Bucket must be empty first                                       |
| `ListObjectsV2`                                                             | Supports `prefix`, `delimiter`, `max-keys`, `continuation-token` |
| `GetBucketLocation`                                                         | Returns the configured region                                    |
| `GetBucketCors` / `PutBucketCors` / `DeleteBucketCors`                      | CORS configuration                                               |
| `GetBucketAcl`                                                              | Read-only; returns the stored ACL                                |
| `GetBucketPolicy`                                                           | Read-only; returns the stored policy                             |
| `GetBucketTagging` / `PutBucketTagging` / `DeleteBucketTagging`             | Tag management                                                   |
| `GetBucketVersioning`                                                       | Returns stored config; versioning is not enforced                |
| `GetBucketLifecycle` / `PutBucketLifecycle` / `DeleteBucketLifecycle`       | Config is stored but rules are not enforced                      |
| `GetObjectLockConfiguration` / `PutObjectLockConfiguration`                 | Config is stored; enforcement is limited                         |
| `GetPublicAccessBlock` / `PutPublicAccessBlock` / `DeletePublicAccessBlock` | Supported                                                        |

### Objects

| Operation                                                       | Notes                                                                                                                                               |
| --------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GetObject`                                                     | Supports `Range` header for partial reads, and `response-*` header overrides (e.g. `response-content-disposition`) on signed and presigned requests |
| `HeadObject`                                                    | Returns object metadata; honors `response-*` overrides on signed requests                                                                           |
| `CopyObject`                                                    | Server-side copy; `x-amz-copy-source` may be fully URL-encoded                                                                                      |
| `PutObject`                                                     | Supports `Content-Type`, `Content-Disposition`, `Cache-Control`, custom `x-amz-meta-*` headers                                                      |
| `DeleteObject`                                                  | Soft-deletes the object on the current branch                                                                                                       |
| `DeleteObjects`                                                 | Batch delete up to 1,000 keys per request                                                                                                           |
| `GetObjectAcl`                                                  | Read-only                                                                                                                                           |
| `GetObjectTagging` / `PutObjectTagging` / `DeleteObjectTagging` | Tag management                                                                                                                                      |
| `GetObjectAttributes`                                           | Returns ETag, size, and checksum                                                                                                                    |

### Multipart upload

| Operation                 | Notes                                          |
| ------------------------- | ---------------------------------------------- |
| `CreateMultipartUpload`   | Initiates a multipart upload                   |
| `UploadPart`              | Uploads a single part                          |
| `UploadPartCopy`          | Copies a part from another object              |
| `CompleteMultipartUpload` | Finalises the upload                           |
| `AbortMultipartUpload`    | Cancels and cleans up                          |
| `ListMultipartUploads`    | Lists in-progress uploads                      |
| `ListParts`               | Lists uploaded parts for an in-progress upload |

### Presigned requests

| Operation                   | Notes                                                             |
| --------------------------- | ----------------------------------------------------------------- |
| Presigned GET / PUT         | Supported via `X-Amz-Algorithm=AWS4-HMAC-SHA256` query parameters |
| Browser form uploads (POST) | Supported                                                         |
| Presigned URL expiry        | Configurable via `X-Amz-Expires`                                  |

### CORS

| Operation                                              | Notes                     |
| ------------------------------------------------------ | ------------------------- |
| `OPTIONS` preflight                                    | Handled automatically     |
| `GetBucketCors` / `PutBucketCors` / `DeleteBucketCors` | Full CORS rule management |

A bucket that Neon creates (with `neon.ts` or the Neon CLI) comes with a default CORS rule. It allows every origin (`*`), any header, and the `GET`, `PUT`, `POST`, `HEAD`, and `DELETE` methods. Browser uploads and downloads with presigned URLs work without setup. `GetBucketCors` returns that rule. A bucket created with the S3 `CreateBucket` operation has no CORS rule, so add one with `PutBucketCors` before browsers use it. To allow only your app's origins, replace it with `PutBucketCors`. Preflight requests from other origins then get `403`. `DeleteBucketCors` removes CORS from the bucket entirely rather than restoring the default, so browser requests to the bucket stop working.

## Not supported

The following operations return `501 Not Implemented`:

| Operation                                                                  | Category                      |
| -------------------------------------------------------------------------- | ----------------------------- |
| `PutBucketAcl`, `PutBucketPolicy`, `PutObjectAcl`                          | ACL/policy writes via S3 wire |
| `GetBucketNotificationConfiguration`, `PutBucketNotificationConfiguration` | Event notifications           |
| `GetBucketLogging`, `PutBucketLogging`                                     | Server-side logging           |
| `GetBucketEncryption`, `PutBucketEncryption`                               | Encryption configuration      |
| `GetBucketReplication`, `PutBucketReplication`                             | Cross-region replication      |
| `GetBucketWebsite`, `PutBucketWebsite`                                     | Static website hosting        |
| `GetBucketAccelerateConfiguration`, `PutBucketAccelerateConfiguration`     | Transfer acceleration         |
| `SelectObjectContent`                                                      | S3 Select queries             |
| `RestoreObject`                                                            | Glacier restore               |
| `GetObjectTorrent`                                                         | BitTorrent                    |

<Admonition type="note">
To set a bucket's access level (`private` or `public_read`), use the [Neon Console or API](/docs/storage/buckets#access-levels) instead of `PutBucketAcl` or `PutBucketPolicy`.
</Admonition>

## Known limitations

- **Path-style addressing only.** Virtual-hosted-style requests (`bucket.host/key`) are not supported. Always set `forcePathStyle: true` in the AWS SDK for JavaScript, or use `endpoint_url` in boto3.
- **SigV4 only.** AWS Signature Version 2 (SigV2) is not supported.
- **`response-*` overrides are ignored on anonymous requests.** Unsigned requests to public-read objects always return the stored headers, while AWS S3 returns `400 InvalidRequest`. Use a presigned URL to set a download filename or content type.
- **Lifecycle rules stored but not enforced.** `PutBucketLifecycle` accepts and stores configuration, but expiration and transition rules do not run.
- **Versioning stored but not enforced.** Versioning configuration is stored and echoed. Objects always return `x-amz-version-id: null`.
- **No bucket notifications.** SNS/SQS integration is not available.
- **Branches, not regions.** Buckets are scoped to a branch and stored in your project's region only. `GetBucketLocation` returns the configured region string, but bucket selection is always branch-based.

<NeedHelp/>
