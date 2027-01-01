---
title: Buckets
subtitle: Create and manage storage buckets
summary: >-
  Neon Object Storage buckets hold your objects and branch with your database. Create
  buckets via the Neon Console, the Neon API, or the S3 API. Set the access
  level to private or public_read to control who can read objects.
enableTableOfContents: true
updatedOn: '2026-12-23T18:09:22.758Z'
---

A bucket is a named container for objects in Neon Object Storage. Buckets are scoped to a branch and inherit from parent branches when a new branch is created. No data is copied on fork.

For object size and storage limits, see [Limits](/docs/storage/overview#limits).

## Create a bucket

You can create a bucket from the Neon Console, the Neon CLI, the Neon API, or directly via the S3 API.

**Neon Console**

In the Neon Console, navigate to your project, select a branch, and open the **Object storage** page. Click **Create bucket** (on a branch with no buckets yet, click **create a bucket yourself**), enter a bucket name, choose a visibility (**Private** or **Public**), and click **Create bucket**.

<CodeTabs labels={["neon", "Neon API", "TypeScript", "Python", "AWS CLI"]}>

```bash
neon buckets create my-bucket
```

```bash shouldWrap
curl -X POST "https://console.neon.tech/api/v2/projects/{project_id}/branches/{branch_id}/buckets" \
  -H "Authorization: Bearer $NEON_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"name": "my-bucket", "access_level": "private"}'
```

```typescript shouldWrap
import { S3Client, CreateBucketCommand } from '@aws-sdk/client-s3';

const client = new S3Client({
  region: process.env.AWS_REGION,
  endpoint: process.env.AWS_ENDPOINT_URL_S3,
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID!,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY!,
  },
  forcePathStyle: true,
});

await client.send(new CreateBucketCommand({ Bucket: 'my-bucket' }));
```

```python shouldWrap
import boto3, os

client = boto3.client(
    's3',
    region_name=os.environ['AWS_REGION'],
    endpoint_url=os.environ['AWS_ENDPOINT_URL_S3'],
    aws_access_key_id=os.environ['AWS_ACCESS_KEY_ID'],
    aws_secret_access_key=os.environ['AWS_SECRET_ACCESS_KEY'],
)

client.create_bucket(Bucket='my-bucket')
```

```bash shouldWrap
aws s3api create-bucket \
  --bucket my-bucket \
  --region us-east-2 \
  --endpoint-url "$AWS_ENDPOINT_URL_S3"
```

</CodeTabs>

Creating a `public_read` bucket requires the project **Admin** role in organizations that use [per-project permissions](/docs/manage/user-permissions#per-project-permissions). Organization API keys aren't subject to this check. Editors can create private buckets.

To create a `public_read` bucket with neon:

```bash
neon buckets create my-public-bucket --access-level public_read
```

<Admonition type="note">
`AWS_ENDPOINT_URL_S3` is your branch's storage endpoint. See [Get started](/docs/storage/get-started) for how to obtain it.
</Admonition>

## Access levels

Every bucket has an access level that controls who can read objects in it.

| Access level  | Reads                                 | Writes                     |
| ------------- | ------------------------------------- | -------------------------- |
| `private`     | Require a valid credential            | Require a valid credential |
| `public_read` | Open to anyone (no credential needed) | Require a valid credential |

The default is `private`. Set the access level when you create the bucket in the Console, with `neon`, or with the Neon API. It can't be changed later. To change it, create a new bucket with the access level you want and copy the objects to it.

<Admonition type="note">
Access level is set through the Neon Console, `neon`, or the Neon API, not through the S3 API. S3 ACL and bucket policy writes (PutBucketAcl, PutBucketPolicy, PutObjectAcl), and public canned ACLs on CreateBucket or PutObject, return `501 Not Implemented`. A bucket created with an S3 client is always private.
</Admonition>

**public_read example**

Objects in a `public_read` bucket are accessible at:

```
https://<branch-id>.storage.c-<N>.us-east-2.aws.neon.tech/my-public-bucket/<object-key>
```

Requests to this URL are served from your project's region. Object Storage doesn't use a CDN. See [Limits](/docs/storage/overview#limits).

To serve these objects through your own CDN, use your production branch's endpoint as the origin and set `Cache-Control` when you upload objects to control how long the CDN caches them. Presigned URLs aren't cacheable because each one is unique.

## List buckets

<CodeTabs labels={["neon", "TypeScript", "Python", "AWS CLI"]}>

```bash
neon buckets list
```

```typescript shouldWrap
import { S3Client, ListBucketsCommand } from '@aws-sdk/client-s3';

const { Buckets } = await client.send(new ListBucketsCommand({}));
console.log(Buckets);
```

```python
response = client.list_buckets()
print(response['Buckets'])
```

```bash
aws s3api list-buckets --endpoint-url "$AWS_ENDPOINT_URL_S3"
```

</CodeTabs>

## Delete a bucket

Buckets must be empty before deletion. [Delete all objects](/docs/storage/objects#delete-objects) first, then delete the bucket.

<CodeTabs labels={["neon", "TypeScript", "Python", "AWS CLI"]}>

```bash
neon buckets delete my-bucket
```

```typescript shouldWrap
import { S3Client, DeleteBucketCommand } from '@aws-sdk/client-s3';

await client.send(new DeleteBucketCommand({ Bucket: 'my-bucket' }));
```

```python
client.delete_bucket(Bucket='my-bucket')
```

```bash
aws s3api delete-bucket \
  --bucket my-bucket \
  --endpoint-url "$AWS_ENDPOINT_URL_S3"
```

</CodeTabs>

## Bucket branching

When you create a new branch, it inherits all buckets from its parent, including the objects already in them at the moment of forking — the same copy-on-write model Neon uses for branching Postgres data, so nothing is duplicated upfront. From that point on:

- Creating or deleting a bucket on a child branch does not affect the parent.
- New uploads, overwrites, and deletes on a child branch are only visible on that branch and its descendants, even for objects that existed at fork time.
- The parent branch continues to see its own state unchanged.

This makes it safe to test bucket changes in a preview branch without affecting production. To move objects from a child branch onto its parent, see [Copy objects from a child branch to its parent](/docs/storage/rclone#copy-objects-from-a-child-branch-to-its-parent).

When you [reset a branch from its parent](/docs/guides/reset-from-parent), its buckets and objects reset along with the database. The branch returns to the parent's current state, and any bucket changes you made on it are discarded. A [restore](/docs/postgres/backup-restore/branch-restore) behaves differently: it rolls back Postgres but leaves buckets and objects as they are.

## Next steps

- [Objects](/docs/storage/objects): upload, download, list, and delete objects
- [Authentication](/docs/storage/authentication): credential scopes and branch binding
- [Limits](/docs/storage/overview#limits): object size and usage limits

<NeedHelp/>
