---
title: Get started with Object Storage
subtitle: Upload your first file in minutes
summary: >-
  This quickstart walks you through creating a storage credential, configuring
  a client, creating a bucket, and uploading and downloading your first file.
  Use the Files SDK or any AWS S3-compatible SDK. Just point it at your branch endpoint.
enableTableOfContents: true
redirectFrom:
  - /docs/storage/quickstart
updatedOn: '2026-12-30T19:40:08.881Z'
---

To set up Neon Object Storage with an AI coding assistant, install the Neon Platform (`neon`) and Neon Object Storage skills with the [Neon CLI](/docs/cli):

```bash
neon skills -s neon -s neon-object-storage
```

Without the Neon CLI, run `npx skills add neondatabase/agent-skills -s neon -s neon-object-storage` instead.

To follow this guide, you need:

- A Neon project in AWS US East (Ohio) (`aws-us-east-2`), AWS US East (N. Virginia) (`aws-us-east-1`), AWS Europe (Frankfurt) (`aws-eu-central-1`), or AWS Asia Pacific (Singapore) (`aws-ap-southeast-1`). Support is expanding toward [all regions](/docs/introduction/regions).
- The Neon CLI installed and authenticated if you use the recommended `neon.ts` flow
- A Neon API key in `NEON_API_KEY` if you use the manual API flow

## Recommended: enable storage with neon.ts

The recommended way to enable storage and get credentials is via `neon.ts`, Neon's infrastructure-as-code config file. Install the config package, link your local app to the Neon project and branch you want to target, declare buckets under the top-level `buckets` key, then run `neon deploy` to provision them on the linked branch and pull credentials into your env file automatically (an existing `.env`, otherwise `.env.local`):

```bash
npm install @neon/config
neon link           # choose the project and branch for this app
neon branches list  # confirm the linked target branch before deploy
```

```typescript filename="neon.ts"
import { defineConfig } from '@neon/config/v1';

export default defineConfig({
  buckets: {
    'my-bucket': {},                          // private (default)
    'public-assets': { access: 'public_read' },
  },
});
```

Each key under `buckets` is the bucket's S3 name, with no branch or project prefix.

To declare a bucket without editing `neon.ts` by hand, run `neon config add bucket my-bucket` (add `--access public_read` for anonymous reads). See [`neon config add`](/docs/cli/config#add).

```bash
neon deploy          # provisions buckets and writes AWS_* vars to .env (or .env.local)
```

After deploy, your env file (`.env` if you have one, otherwise `.env.local`) contains `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_ENDPOINT_URL_S3`, and `AWS_REGION`. Skip to [Configure your client](#configure-your-client) below.

<Admonition type="note" title="Using AWS services in the same app?">
If your env file already has AWS keys, for example for AWS itself or another storage provider, `neon deploy` replaces them with the Neon values. To leave the file unchanged, run `neon deploy --no-env-pull`.

These are the standard AWS variable names, so every AWS SDK client in the app reads them, not only your storage client. If the app also calls AWS itself (for example, Amazon SES or your own S3 buckets), those calls would sign with your Neon credential. In that case, store the Neon values under your own names and pass them to the storage client explicitly: the Files SDK `neon()` adapter accepts `endpoint`, `region`, `accessKeyId`, and `secretAccessKey`.
</Admonition>

Already deployed? Pull the vars again with:

```bash
neon env pull
```

---

If you prefer to manage storage yourself, with no `neon.ts`, the Neon CLI alone is enough: create the bucket, then pull the branch's storage variables. A new project comes with a default storage credential, and `neon env pull` writes it with the endpoint and region:

```bash
neon link --no-config   # choose the project and branch for this folder
neon buckets create my-bucket
neon env pull --service object-storage
```

In a script or agent, pass `--project-id <id>` and `-y` (or `--branch <name>`) to `neon link`. See [Non-interactive mode](/docs/cli/link#non-interactive-mode).

The pull fails until the branch has a bucket. To manage credentials yourself instead (for example, for CI or production deployments), follow the steps below. Replace `{project_id}` and `{branch_id}` in the API examples with your own IDs. You can find them in the Neon Console URL, or with `neon projects list` and `neon branches list`.

If you need a new branch, [create it first](/docs/manage/branches#create-a-branch), then wait until the branch is ready before calling object storage APIs. Branch creation is asynchronous, so a freshly-created branch can still be initializing even after the create request returns.

<Steps>

## Find your branch endpoint

Fetch your branch's storage state from the Neon API, or with `neon api /projects/{project_id}/branches/{branch_id}/storage` if you're signed in to the Neon CLI. Do this before creating credentials so you know the branch is ready for Storage calls. The response includes the full S3 endpoint URL, the region, and whether path-style addressing is required:

```bash shouldWrap
curl "https://console.neon.tech/api/v2/projects/{project_id}/branches/{branch_id}/storage" \
  -H "Authorization: Bearer $NEON_API_KEY"
```

```json
{
  "enabled": true,
  "s3_endpoint": "https://br-winter-pond-aptw82ef.storage.c-2.us-east-2.aws.neon.tech",
  "region": "us-east-2",
  "force_path_style": true
}
```

Set these as environment variables:

```bash
export AWS_ENDPOINT_URL_S3=https://br-winter-pond-aptw82ef.storage.c-2.us-east-2.aws.neon.tech
export AWS_REGION=us-east-2
```

A `404` response means object storage is not available for that branch. There is no separate manual enable API call: use the recommended `neon.ts` flow above, or make sure your project is in a supported region: AWS US East (Ohio) (`aws-us-east-2`), AWS US East (N. Virginia) (`aws-us-east-1`), AWS Europe (Frankfurt) (`aws-eu-central-1`), or AWS Asia Pacific (Singapore) (`aws-ap-southeast-1`).

## Create a credential

A new project already has a default storage credential, which `neon env pull` uses. To create a separate one with storage access, with the [Neon CLI](/docs/cli/credentials):

```bash
neon credentials create --scope storage:read --scope storage:write
```

Or use the Neon API:

```bash shouldWrap
curl -X POST "https://console.neon.tech/api/v2/projects/{project_id}/branches/{branch_id}/credentials" \
  -H "Authorization: Bearer $NEON_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"scopes": ["storage:read", "storage:write"], "principal_type": "user"}'
```

The response includes your S3 credentials. Store them immediately. You'll only get them once. See [Authentication](/docs/storage/authentication#mapping-to-your-s3-sdk) for how each field maps to your S3 client.

```json
{
  "token_id": "nak_live_...",
  "s3_secret_access_key": "nsk_live_...",
  ...
}
```

Set these as environment variables:

```bash
export AWS_ACCESS_KEY_ID=nak_live_...   # token_id
export AWS_SECRET_ACCESS_KEY=nsk_live_...   # s3_secret_access_key
```

## Install dependencies

<CodeTabs labels={["Files SDK", "S3 Client", "Python"]}>

```bash shouldWrap
# files-sdk uses @aws-sdk/* packages as peer dependencies; install them alongside it
npm install files-sdk @aws-sdk/client-s3 @aws-sdk/lib-storage @aws-sdk/s3-request-presigner @aws-sdk/s3-presigned-post dotenv
```

```bash
npm install @aws-sdk/client-s3 @aws-sdk/s3-request-presigner dotenv
```

```bash
pip install boto3 python-dotenv
```

</CodeTabs>

## Configure your client

The `neon` adapter is a subpath export (`files-sdk/neon`) that reads `AWS_*` environment variables and configures the Files SDK for Neon's S3-compatible endpoint automatically.

<CodeTabs labels={["Files SDK", "S3 Client", "Python", "AWS CLI"]}>

```typescript shouldWrap
import { Files } from 'files-sdk';
import { neon } from 'files-sdk/neon';

export const files = new Files({ adapter: neon({ bucket: 'my-bucket' }) });
```

```typescript shouldWrap
import { S3Client } from '@aws-sdk/client-s3';
import dotenv from 'dotenv';

dotenv.config({ path: ['.env', '.env.local'] });

export const client = new S3Client({
  region: process.env.AWS_REGION,
  endpoint: process.env.AWS_ENDPOINT_URL_S3,
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID!,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY!,
  },
  forcePathStyle: true,
  // Recent SDK versions default to embedding a checksum in presigned PUT
  // URLs computed from an empty body (since no body exists at presign
  // time), which rejects any upload with real content. This restores the
  // upload/download behavior below and the presigned PUT URL in
  // Objects (/docs/storage/objects#presigned-urls).
  requestChecksumCalculation: 'WHEN_REQUIRED',
});
```

```python shouldWrap
import boto3
import os
from dotenv import load_dotenv

load_dotenv()
load_dotenv('.env.local')

client = boto3.client(
    's3',
    region_name=os.environ['AWS_REGION'],
    endpoint_url=os.environ['AWS_ENDPOINT_URL_S3'],
    aws_access_key_id=os.environ['AWS_ACCESS_KEY_ID'],
    aws_secret_access_key=os.environ['AWS_SECRET_ACCESS_KEY'],
)
```

```bash shouldWrap
# The AWS CLI reads AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY, and AWS_REGION
# from the environment automatically. Pass --endpoint-url on each command
# (shown below) rather than running `aws configure set endpoint_url`, which
# would overwrite your default profile's endpoint for all AWS CLI usage,
# not just Neon.
```

</CodeTabs>

<Admonition type="note">
If you're using [Neon Functions](/docs/compute/functions/overview), a deployed function gets the `AWS_*` credentials automatically, whether or not you declare a bucket in `neon.ts`. No `.env` setup is needed inside a function. See [Environment variables](/docs/compute/functions/environment-variables).
</Admonition>

## Create a bucket

Create the bucket before uploading, or declare it in `neon.ts` and run `neon deploy`:

```bash
neon buckets create my-bucket
```

See [Buckets](/docs/storage/buckets#create-a-bucket) for Neon API, S3 SDK, Python, and AWS CLI examples.

## Upload a file

<CodeTabs labels={["Files SDK", "S3 Client", "Python", "AWS CLI"]}>

```typescript shouldWrap
import { files } from './client';

await files.upload('hello.txt', 'Hello from Neon Object Storage!', {
  contentType: 'text/plain',
});

console.log('Uploaded!');
```

```typescript shouldWrap
import { PutObjectCommand } from '@aws-sdk/client-s3';
import { client } from './client';

await client.send(new PutObjectCommand({
  Bucket: 'my-bucket',
  Key: 'hello.txt',
  Body: 'Hello from Neon Object Storage!',
  ContentType: 'text/plain',
}));

console.log('Uploaded!');
```

```python shouldWrap
client.put_object(
    Bucket='my-bucket',
    Key='hello.txt',
    Body='Hello from Neon Object Storage!',
    ContentType='text/plain',
)

print('Uploaded!')
```

```bash shouldWrap
aws s3 cp hello.txt s3://my-bucket/hello.txt \
  --endpoint-url "$AWS_ENDPOINT_URL_S3"
```

</CodeTabs>

## Download a file

<CodeTabs labels={["Files SDK", "S3 Client", "Python", "AWS CLI"]}>

```typescript shouldWrap
import { files } from './client';

const result = await files.download('hello.txt');
const text = await result.text();
console.log(text); // Hello from Neon Object Storage!
```

```typescript shouldWrap
import { GetObjectCommand } from '@aws-sdk/client-s3';
import { client } from './client';

const response = await client.send(new GetObjectCommand({
  Bucket: 'my-bucket',
  Key: 'hello.txt',
}));

const text = await response.Body?.transformToString();
console.log(text); // Hello from Neon Object Storage!
```

```python
response = client.get_object(Bucket='my-bucket', Key='hello.txt')
print(response['Body'].read().decode('utf-8'))  # Hello from Neon Object Storage!
```

```bash shouldWrap
aws s3 cp s3://my-bucket/hello.txt ./downloaded.txt \
  --endpoint-url "$AWS_ENDPOINT_URL_S3"
```

</CodeTabs>

</Steps>

## Deploy to Vercel

`neon deploy` and `neon env pull` write storage variables to your local env file only. The [Vercel-Managed Integration](/docs/guides/vercel-managed-integration#environment-variables-set-by-the-integration) sets them on your Vercel deployments. The Neon-Managed Integration sets them only if you select them in its settings. With a manual connection, to add them to your Vercel project from a terminal, see [Add Object Storage variables](/docs/guides/vercel-manual#add-object-storage-variables).

## Next steps

- [Buckets](/docs/storage/buckets): access levels, bucket branching, and the Console UI
- [Objects](/docs/storage/objects): list, delete, multipart uploads, and presigned URLs
- [Authentication](/docs/storage/authentication): credential scopes, branch binding, and rotation
- [Authorize user access to files](/docs/storage/user-files): private files for signed-in users
- [with-files-sdk](https://github.com/neondatabase/examples/tree/main/with-files-sdk): working example showing how to upload files to a branch-scoped bucket using the Files SDK and its `neon` adapter

<NeedHelp/>
