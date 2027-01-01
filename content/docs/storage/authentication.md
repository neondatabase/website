---
title: Object storage authentication
subtitle: How Neon credentials map to S3 access keys
summary: >-
  Neon Object Storage uses Neon credentials with storage:read and storage:write scopes.
  Each credential maps to an S3 Access Key ID and Secret Access Key. Credentials
  are scoped to a branch and valid for that branch and all its descendants.
enableTableOfContents: true
updatedOn: '2026-12-16T10:42:07.099Z'
---

Neon Object Storage uses the same scoped-credential system as [AI Gateway](/docs/ai-gateway/authentication): one credential API mints branch-scoped tokens that differ by scope (Object Storage uses `storage:read` and `storage:write`). You create a scoped credential via the Neon API, and it maps directly to the S3 Access Key ID and Secret Access Key your SDK expects. No AWS account or IAM configuration required.

## Creating a credential

An object storage credential requires at minimum one of:

- [`storage:read`](#read-vs-write-scopes): allows GetObject, HeadObject, ListObjects, ListBuckets, ListParts, and ListMultipartUploads
- [`storage:write`](#read-vs-write-scopes): allows PutObject, DeleteObject, and other writes, but no reads. Add `storage:read` when the same credential also downloads or lists objects.

<Tabs labels={["CLI", "Console", "API"]}>
<TabItem>

Create a credential with the [Neon CLI](/docs/cli/credentials):

```bash
neon credentials create --scope storage:read --scope storage:write --name my-app-credential
```

The `api_token` and `s3_secret_access_key` are printed once, so store them right away. Map `token_id` to `AWS_ACCESS_KEY_ID` and `s3_secret_access_key` to `AWS_SECRET_ACCESS_KEY` (see [Mapping to your S3 SDK](#mapping-to-your-s3-sdk)). Run it in a directory [linked](/docs/cli/link) to your project, or pass `--project-id` and `--branch`.

</TabItem>
<TabItem>

In the Neon Console, click **Connect** at the top of the sidebar and open the **Storage** tab. Use the client selector to pick **S3 client**, **Files SDK**, or **Python** for a ready-to-run snippet, or **Parameters only** for the raw `.env`. Click **Reveal credential** to show `AWS_SECRET_ACCESS_KEY`, **Copy credentials** to copy it, or **Rotate credentials** to issue new keys.

![Connect to your branch modal with the Storage tab open](/docs/connect/connect_to_branch_storage_tab.png)

To create a separate credential with only the scopes you need, open your project's **Settings** > **Credentials**, select **Create credential**, enter a name, and choose `storage:read`, `storage:write`, or both. Copy the secret right away.

```text
AWS_ENDPOINT_URL_S3=https://br-cool-darkness-a1b2c3d4.storage.c-1.us-east-2.aws.neon.tech
AWS_ACCESS_KEY_ID=nak_live_...
AWS_SECRET_ACCESS_KEY=nsk_live_...
AWS_REGION=us-east-2
```

The Connect dialog reveals and rotates the current credential. To list all credentials for the branch or revoke one, use the [Neon CLI](/docs/cli/credentials) or the API (below).

</TabItem>
<TabItem>

```bash shouldWrap
curl -X POST "https://console.neon.tech/api/v2/projects/{project_id}/branches/{branch_id}/credentials" \
  -H "Authorization: Bearer $NEON_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"scopes": ["storage:read", "storage:write"], "principal_type": "user", "name": "my-app-credential"}'
```

The `name` and `expires_at` fields are optional. Set `expires_at` to an RFC 3339 timestamp between 1 minute and 365 days from now. Values outside that range return `400`. If you leave it out, the credential never expires. After it expires, S3 requests with the credential return `403 InvalidAccessKeyId`. Rotating a credential keeps its expiry. An expired credential can't be shown again or rotated (both return `404`), but you can still revoke it.

The response includes these fields:

```json
{
  "token_id": "nak_live_...",
  "token_id_short": "9043e374b584...",
  "name": "my-app-credential",
  "api_token": "nt_live_...",
  "s3_secret_access_key": "nsk_live_...",
  "scopes": ["storage:read", "storage:write"],
  "branch_id": "br-winter-pond-aptw82ef",
  "created_at": "2026-06-08T00:00:00Z",
  "expires_at": null
}
```

</TabItem>
</Tabs>

## Mapping to your S3 SDK

| Neon credential field  | S3 SDK parameter  |
| ---------------------- | ----------------- |
| `token_id`             | Access Key ID     |
| `s3_secret_access_key` | Secret Access Key |
| `us-east-2`            | Region            |

<Admonition type="warning">
Store `api_token` and `s3_secret_access_key` in a secrets manager or environment variables right away. If you lose them, you can [show them again or rotate the credential](#listing-credentials).
</Admonition>

Configure your S3 client using these values:

<CodeTabs labels={["TypeScript", "Python", "AWS CLI"]}>

```typescript shouldWrap
import { S3Client } from '@aws-sdk/client-s3';

const client = new S3Client({
  region: process.env.AWS_REGION,
  endpoint: process.env.AWS_ENDPOINT_URL_S3,
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID!,   // token_id
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY!, // s3_secret_access_key
  },
  forcePathStyle: true,
});
```

```python shouldWrap
import boto3, os

client = boto3.client(
    's3',
    region_name=os.environ['AWS_REGION'],
    endpoint_url=os.environ['AWS_ENDPOINT_URL_S3'],
    aws_access_key_id=os.environ['AWS_ACCESS_KEY_ID'],         # token_id
    aws_secret_access_key=os.environ['AWS_SECRET_ACCESS_KEY'], # s3_secret_access_key
)
```

```bash
# These env vars are already in AWS-standard form; no remapping needed.
export AWS_ACCESS_KEY_ID=nak_live_...
export AWS_SECRET_ACCESS_KEY=nsk_live_...
export AWS_REGION=us-east-2
```

</CodeTabs>

<Admonition type="note">
`forcePathStyle: true` is required for the AWS SDK for JavaScript when using a custom S3 endpoint.
</Admonition>

## Pull credentials with neon

For local development, `neon env pull` writes storage credentials to your `.env` file automatically. No manual copy-paste from the API response:

```bash
neon env pull --file .env.local
```

This populates `AWS_ENDPOINT_URL_S3`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, and `AWS_REGION` for the current branch alongside your database connection string. To check the current credential status:

```bash
neon config status
```

For production deployments, use the [API-based workflow](#creating-a-credential) to create named, scoped credentials.

## Read vs write scopes

Issue separate credentials for read and write access when you want to limit exposure:

- **Server-side code** that uploads files: `storage:write`, plus `storage:read` if it also lists objects or resumes multipart uploads
- **Server-side code** that uploads files and serves them back, including presigned GET URLs: `storage:read` and `storage:write`. `storage:write` alone doesn't include reads.
- **Client-side or CDN code** that only fetches: `storage:read`
- **Presigned URLs**: generate these server-side from a credential with the scope the request needs: `storage:read` for downloads, `storage:write` for uploads. Neon checks the signing credential's scopes when the URL is used, and the URL itself requires no credential in the browser.

The S3 data plane enforces scope on every request. A credential without a storage scope returns `403 AccessDenied` on all S3 operations. Server-side COPY requires both `storage:read` and `storage:write`.

## Credentials in Neon Functions

When your code runs inside Neon Functions, Neon injects storage credentials automatically. You don't need to create a credential:

| Variable                | Value                                    |
| ----------------------- | ---------------------------------------- |
| `AWS_ACCESS_KEY_ID`     | S3 Access Key ID                         |
| `AWS_SECRET_ACCESS_KEY` | S3 Secret Access Key                     |
| `AWS_ENDPOINT_URL_S3`   | Branch S3 endpoint URL                   |
| `AWS_REGION`            | Object storage region (e.g. `us-east-2`) |

See [Environment variables](/docs/compute/functions/environment-variables) for the full list of variables Neon injects into a function.

Credentials are branch-scoped and tied to the function's serving branch. Injected values are defaults, not reserved names: a user-supplied environment variable with the same name (set via `--env` or in `neon.ts`) overrides the injected credential, same as any other Neon-injected variable. See [Environment variables](/docs/compute/functions/environment-variables#user-defined-variables). Because the credentials use AWS-standard names, the AWS SDK picks them up automatically when you don't override them. Only `forcePathStyle` needs explicit configuration:

```typescript
import { S3Client } from '@aws-sdk/client-s3';

const client = new S3Client({
  region: process.env.AWS_REGION,
  endpoint: process.env.AWS_ENDPOINT_URL_S3,
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID!,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY!,
  },
  forcePathStyle: true,
});
```

## How branch binding works

Each credential is tied to the branch it was created on. It is valid for:

- That branch (the anchor branch)
- Any branch descended from it: preview branches, feature branches, CI branches

It's **not** valid for branches outside that lineage.

```
main  ──── credential valid here
  └── preview/feature-x  ──── and here
        └── preview/sub-branch  ──── and here
staging  ──── credential NOT valid here (different lineage)
```

## Listing credentials

To list the credentials on the current branch, use the [Neon CLI](/docs/cli/credentials) (`neon credentials list`) or the API. Both list each credential's token ID, name, principal type, scopes, and creation date:

```bash shouldWrap
curl "https://console.neon.tech/api/v2/projects/{project_id}/branches/{branch_id}/credentials" \
  -H "Authorization: Bearer $NEON_API_KEY"
```

This returns credential metadata, without secrets. To show a credential's secrets again, use `neon credentials reveal <token_id>` or the [reveal API](/docs/reference/api/credentials/reveal-credential). A credential created before reveal was available returns `409`; [rotate it](#revoking-credentials) instead.

## Revoking credentials

To revoke, use the [Neon CLI](/docs/cli/credentials) (`neon credentials revoke <token_id>`) or the API:

```bash shouldWrap
curl -X DELETE "https://console.neon.tech/api/v2/projects/{project_id}/branches/{branch_id}/credentials/{token_id}" \
  -H "Authorization: Bearer $NEON_API_KEY"
```

With the [Neon CLI](/docs/cli/credentials), run `neon credentials list` to find a credential, then revoke it by its `token_id`:

```bash
neon credentials revoke <token_id>
```

To rotate a credential in place, run `neon credentials rotate <token_id>` or use the [rotate API](/docs/reference/api/credentials/rotate-credential). This mints a new `s3_secret_access_key` while keeping the `token_id` (your `AWS_ACCESS_KEY_ID`) the same, so you only update the secret. Otherwise, create a new credential, update your environment variables, then revoke the old one.

## Common errors

| Error                       | Cause                                    | Fix                                                                                                                                                                           |
| --------------------------- | ---------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `403 InvalidAccessKeyId`    | `token_id` is wrong, revoked, or expired | Check `AWS_ACCESS_KEY_ID` is set correctly. Rotating keeps the same ID, but if you replaced the credential with a new one, update the value. If it expired, create a new one. |
| `403 SignatureDoesNotMatch` | Wrong secret access key                  | Check `AWS_SECRET_ACCESS_KEY` is the value from credential creation. If lost, [show it again](#listing-credentials).                                                          |
| `403 AccessDenied`          | Credential lacks the required scope      | Recreate with `storage:read` for downloads and listing, `storage:write` for uploads and deletes, or both                                                                      |
| `403 AccessDenied`          | Branch not in credential lineage         | Use a credential created on this branch or an ancestor                                                                                                                        |

<NeedHelp/>
