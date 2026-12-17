---
title: Objects
subtitle: Upload, download, list, and delete files
summary: >-
  Work with objects in Neon Object Storage using the Files SDK, any S3-compatible SDK,
  or the AWS CLI. Supports single-part and multipart uploads, range requests,
  batch deletes, and presigned URLs for browser-side access.
enableTableOfContents: true
updatedOn: '2026-12-07T15:15:01.449Z'
---

Objects in Neon Object Storage are files stored inside a bucket. Every object has a key (its path within the bucket), a body, a content type, and optional metadata. Objects branch with your database. Each branch inherits the parent's objects at the moment of forking without copying any data.

The examples below show both the [Files SDK](https://files-sdk.dev) and the AWS S3 client. See [Get started](/docs/storage/get-started) to configure either client, or [Authentication](/docs/storage/authentication) if you need to create a credential.

## Upload

<CodeTabs labels={["Files SDK", "neon", "S3 Client", "Python", "AWS CLI"]}>

```typescript shouldWrap
import { files } from './client';

await files.upload('images/photo.jpg', fileBuffer, {
  contentType: 'image/jpeg',
  metadata: { 'uploaded-by': 'user-123' },
});
```

```bash
neon buckets object put my-bucket/images/photo.jpg --file ./photo.jpg
neon buckets object put my-bucket/images/photo.jpg --file ./photo.jpg --content-type image/jpeg
```

```typescript shouldWrap
import { PutObjectCommand } from '@aws-sdk/client-s3';
import { client } from './client';

await client.send(new PutObjectCommand({
  Bucket: 'my-bucket',
  Key: 'images/photo.jpg',
  Body: fileBuffer,
  ContentType: 'image/jpeg',
  Metadata: {
    'uploaded-by': 'user-123',
  },
}));
```

```python shouldWrap
client.put_object(
    Bucket='my-bucket',
    Key='images/photo.jpg',
    Body=file_bytes,
    ContentType='image/jpeg',
    Metadata={'uploaded-by': 'user-123'},
)
```

```bash shouldWrap
aws s3 cp ./photo.jpg s3://my-bucket/images/photo.jpg \
  --content-type image/jpeg \
  --endpoint-url "$AWS_ENDPOINT_URL_S3"
```

</CodeTabs>

<Admonition type="note">
`neon buckets object put` uploads via a presigned URL and supports files up to 100 MiB (104,857,600 bytes). For larger files or streaming uploads use the AWS SDK with [multipart upload](#multipart-upload).
</Admonition>

## Multipart upload

A single-request upload can be up to 5 GiB. With multipart upload, an object can be up to 10 GiB, so use multipart upload for objects larger than 5 GiB (AWS recommends it above 100 MB). Higher limits are planned: paid plans will follow standard [S3 limits](https://aws.amazon.com/s3/faqs/), with objects up to 5 TB. For large files, the AWS SDK automatically uses multipart upload above a configurable threshold. You can also initiate multipart upload manually for fine-grained control. Multipart upload makes large uploads more reliable because each part is retried independently. For all size and capacity limits, see [Limits](/docs/storage/overview#limits).

<CodeTabs labels={["TypeScript", "Python"]}>

```typescript shouldWrap
import { Upload } from '@aws-sdk/lib-storage';
import { client } from './client';
import { createReadStream } from 'fs';

const upload = new Upload({
  client,
  params: {
    Bucket: 'my-bucket',
    Key: 'large-file.zip',
    Body: createReadStream('./large-file.zip'),
  },
  partSize: 10 * 1024 * 1024, // 10 MiB per part
});

await upload.done();
```

```python shouldWrap
import boto3

# boto3 handles multipart automatically via upload_file/upload_fileobj
client.upload_file(
    './large-file.zip',
    'my-bucket',
    'large-file.zip',
    Config=boto3.s3.transfer.TransferConfig(
        multipart_threshold=10 * 1024 * 1024,
        multipart_chunksize=10 * 1024 * 1024,
    ),
)
```

</CodeTabs>

To upload large files from a browser with pause, resume, and recovery after a page reload, see [Resumable uploads](/docs/storage/uploads/resumable-uploads).

## Download

In organizations that use [per-project permissions](/docs/manage/user-permissions#per-project-permissions), reading object contents requires the **Editor** role. The Neon Console, CLI, and API check your role on each download or presigned download URL request. S3-compatible SDKs, including the Files SDK, sign requests with a credential, and only Editors and Admins can create or reveal one. Viewers can list buckets and objects but can't read their contents.

<CodeTabs labels={["Files SDK", "neon", "S3 Client", "Python", "AWS CLI"]}>

```typescript shouldWrap
import { files } from './client';

const result = await files.download('images/photo.jpg');
const buffer = await result.arrayBuffer();
```

```bash
# Downloads to ./photo.jpg by default; use --file to specify a different path
neon buckets object get my-bucket/images/photo.jpg
neon buckets object get my-bucket/images/photo.jpg --file ./downloads/photo.jpg
```

```typescript shouldWrap
import { GetObjectCommand } from '@aws-sdk/client-s3';
import { client } from './client';

const response = await client.send(new GetObjectCommand({
  Bucket: 'my-bucket',
  Key: 'images/photo.jpg',
}));

// Stream to a file
const stream = response.Body as NodeJS.ReadableStream;
stream.pipe(fs.createWriteStream('./photo.jpg'));
```

```python
response = client.get_object(Bucket='my-bucket', Key='images/photo.jpg')
with open('./photo.jpg', 'wb') as f:
    f.write(response['Body'].read())
```

```bash shouldWrap
aws s3 cp s3://my-bucket/images/photo.jpg ./photo.jpg \
  --endpoint-url "$AWS_ENDPOINT_URL_S3"
```

</CodeTabs>

You can use range requests for partial downloads:

```typescript shouldWrap
const response = await client.send(new GetObjectCommand({
  Bucket: 'my-bucket',
  Key: 'video.mp4',
  Range: 'bytes=0-1048575', // first 1 MiB
}));
```

## List objects

Use a prefix to filter results. The Files SDK returns a flat array of items; the S3 client supports a delimiter to simulate folder structure.

<CodeTabs labels={["Files SDK", "neon", "S3 Client", "Python", "AWS CLI"]}>

```typescript shouldWrap
import { files } from './client';

const { items } = await files.list({ prefix: 'images/' });
for (const item of items) {
  console.log(item.key, item.size);
}
```

```bash
# Folder-collapsed view by default (same as aws s3 ls)
neon buckets object list my-bucket

# List objects under a prefix
neon buckets object list my-bucket/images/

# Flat listing of every key, no folder collapsing
neon buckets object list my-bucket --recursive
```

```typescript shouldWrap
import { ListObjectsV2Command } from '@aws-sdk/client-s3';
import { client } from './client';

const response = await client.send(new ListObjectsV2Command({
  Bucket: 'my-bucket',
  Prefix: 'images/',
  Delimiter: '/',
}));

// Objects in images/
console.log(response.Contents);

// Sub-folders (common prefixes)
console.log(response.CommonPrefixes);
```

```python
response = client.list_objects_v2(
    Bucket='my-bucket',
    Prefix='images/',
    Delimiter='/',
)

# Objects in images/
print(response.get('Contents', []))

# Sub-folders
print(response.get('CommonPrefixes', []))
```

```bash shouldWrap
aws s3 ls s3://my-bucket/images/ \
  --endpoint-url "$AWS_ENDPOINT_URL_S3"
```

</CodeTabs>

For buckets with more than 1,000 objects, paginate using `ContinuationToken`:

```typescript shouldWrap
let token: string | undefined;
do {
  const response = await client.send(new ListObjectsV2Command({
    Bucket: 'my-bucket',
    ContinuationToken: token,
  }));
  for (const obj of response.Contents ?? []) {
    console.log(obj.Key);
  }
  token = response.NextContinuationToken;
} while (token);
```

## Delete objects

**Single object:**

<CodeTabs labels={["Files SDK", "neon", "S3 Client", "Python", "AWS CLI"]}>

```typescript shouldWrap
import { files } from './client';

await files.delete('images/photo.jpg');
```

```bash
neon buckets object delete my-bucket/images/photo.jpg
```

```typescript shouldWrap
import { DeleteObjectCommand } from '@aws-sdk/client-s3';

await client.send(new DeleteObjectCommand({
  Bucket: 'my-bucket',
  Key: 'images/photo.jpg',
}));
```

```python
client.delete_object(Bucket='my-bucket', Key='images/photo.jpg')
```

```bash shouldWrap
aws s3 rm s3://my-bucket/images/photo.jpg \
  --endpoint-url "$AWS_ENDPOINT_URL_S3"
```

</CodeTabs>

**Batch delete (up to 1,000 objects per request):**

<CodeTabs labels={["Files SDK", "S3 Client", "Python"]}>

```typescript shouldWrap
import { files } from './client';

await files.delete(['images/photo1.jpg', 'images/photo2.jpg']);
```

```typescript shouldWrap
import { DeleteObjectsCommand } from '@aws-sdk/client-s3';

await client.send(new DeleteObjectsCommand({
  Bucket: 'my-bucket',
  Delete: {
    Objects: [
      { Key: 'images/photo1.jpg' },
      { Key: 'images/photo2.jpg' },
    ],
  },
}));
```

```python
client.delete_objects(
    Bucket='my-bucket',
    Delete={
        'Objects': [
            {'Key': 'images/photo1.jpg'},
            {'Key': 'images/photo2.jpg'},
        ]
    },
)
```

</CodeTabs>

**Delete a folder (all objects under a prefix):**

<CodeTabs labels={["neon", "Neon API"]}>

```bash
# The prefix must end with /
neon buckets object delete my-bucket/images/ --recursive
```

```bash shouldWrap
curl -X DELETE \
  "https://console.neon.tech/api/v2/projects/{project_id}/branches/{branch_id}/buckets/my-bucket/objects-by-prefix?prefix=images/" \
  -H "Authorization: Bearer $NEON_API_KEY"
```

</CodeTabs>

## Presigned URLs

Generate a time-limited URL that allows a browser or unauthenticated client to upload or download a specific object, without exposing your credentials.

The Files SDK and S3 clients sign presigned URLs locally with their credential, so there's no role check when you create one that way. A presigned URL works until it expires, for up to 7 days, even if the person who created it loses access to the project. A URL you sign locally stops working sooner if its signing credential is revoked, rotated, or expires.

Browsers can use presigned URLs on a bucket that Neon created without any CORS setup, since its default CORS rule allows every origin. To limit it to your app's origins, or to add CORS to a bucket created with the S3 API, see [CORS](/docs/storage/s3-compatibility#cors).

**Presigned GET (download):**

<CodeTabs labels={["Files SDK", "S3 Client", "Python"]}>

```typescript shouldWrap
import { files } from './client';

const url = await files.url('report.pdf', { expiresIn: 3600 }); // 1 hour
console.log(url); // share this URL — no credentials needed
```

```typescript shouldWrap
import { GetObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { client } from './client';

const url = await getSignedUrl(
  client,
  new GetObjectCommand({ Bucket: 'my-bucket', Key: 'report.pdf' }),
  { expiresIn: 3600 }, // 1 hour
);

console.log(url); // share this URL — no credentials needed
```

```python
url = client.generate_presigned_url(
    'get_object',
    Params={'Bucket': 'my-bucket', 'Key': 'report.pdf'},
    ExpiresIn=3600,  # 1 hour
)
print(url)
```

</CodeTabs>

To set the filename the browser saves the download under, sign the URL with a `ResponseContentDisposition` override. The override is covered by the URL's signature, so it can't be changed after signing.

<CodeTabs labels={["S3 Client", "Python"]}>

```typescript shouldWrap
const url = await getSignedUrl(
  client,
  new GetObjectCommand({
    Bucket: 'my-bucket',
    Key: 'report.pdf',
    ResponseContentDisposition: 'attachment; filename="report.pdf"',
  }),
  { expiresIn: 3600 }, // 1 hour
);
```

```python
url = client.generate_presigned_url(
    'get_object',
    Params={
        'Bucket': 'my-bucket',
        'Key': 'report.pdf',
        'ResponseContentDisposition': 'attachment; filename="report.pdf"',
    },
    ExpiresIn=3600,  # 1 hour
)
```

</CodeTabs>

**Presigned PUT (upload from browser):**

<CodeTabs labels={["Files SDK", "S3 Client", "Python"]}>

```typescript shouldWrap
import { files } from './client';

// Returns { url, method, headers } — pass all three to fetch on the client side
const { url, method, headers } = await files.signedUploadUrl('uploads/user-avatar.png', {
  contentType: 'image/png',
  expiresIn: 300, // 5 minutes
});

// On the client side:
// await fetch(url, { method, headers, body: file });
```

```typescript shouldWrap
import { PutObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { client } from './client';

const url = await getSignedUrl(
  client,
  new PutObjectCommand({
    Bucket: 'my-bucket',
    Key: 'uploads/user-avatar.png',
    ContentType: 'image/png',
  }),
  { expiresIn: 300 }, // 5 minutes
);

// On the client side:
// await fetch(url, { method: 'PUT', body: file, headers: { 'Content-Type': 'image/png' } });
```

```python
url = client.generate_presigned_url(
    'put_object',
    Params={
        'Bucket': 'my-bucket',
        'Key': 'uploads/user-avatar.png',
        'ContentType': 'image/png',
    },
    ExpiresIn=300,
)
print(url)
```

</CodeTabs>

## Object branching

Objects branch with your database. When you fork a branch, the child can immediately read every object that existed in the parent's buckets at that point in time, using the same copy-on-write model Neon uses for branching Postgres data, so nothing is duplicated upfront. From that point:

- Uploading a new object to a child branch, or overwriting or deleting one that existed at fork time, is only visible on that branch and its descendants.
- Deleting an object on a child branch does not affect the parent.
- The parent's objects remain unchanged regardless of what happens on child branches.

## Next steps

- [Buckets](/docs/storage/buckets): set access levels, understand bucket branching
- [Authentication](/docs/storage/authentication): credential scopes and read vs write access
- [Trigger on an object upload](/docs/compute/functions/triggers/object-storage): run a function when an object is created

<NeedHelp/>
