---
title: Use rclone with Neon Object Storage
subtitle: Sync files, migrate buckets, rehearse changes on branches, and mount storage locally
summary: >-
  Configure rclone to work with Neon Object Storage over its S3-compatible API.
  Covers remote setup with rclone.conf and environment variables, common copy and
  sync operations, presigned links, migrating buckets from AWS S3, Cloudflare R2,
  or Google Cloud Storage, rehearsing destructive syncs on a Neon branch,
  mounting a bucket locally, and tuning multipart uploads and rate limits.
enableTableOfContents: true
updatedOn: '2026-12-23T18:09:22.758Z'
---

[rclone](https://rclone.org/) is an open-source command-line tool for copying, syncing, migrating, inspecting, and mounting cloud storage. Because [Neon Object Storage](/docs/storage/overview) exposes an S3-compatible API, you can point rclone at any branch's storage endpoint.

## Prerequisites

- [rclone](https://rclone.org/install/) 1.76 or later installed locally (run `rclone version` to verify)
- A Neon project in a [supported region](/docs/introduction/regions#product-availability)
- The [Neon CLI](/docs/cli/install) installed and authenticated (`neon login`) if you get credentials or create buckets from the command line

## Get your storage credentials

rclone needs four values from your target branch: the S3 endpoint URL, the region, an Access Key ID (`token_id`), and a Secret Access Key (`s3_secret_access_key`).

<Tabs labels={["CLI", "Console"]}>
<TabItem>

If your local directory is [linked](/docs/cli/link) to your Neon project and a bucket already existed when you linked it, your env file contains the branch's storage variables. If your directory isn't linked, run `neon link` first. If the branch has no bucket yet, create one to enable Object Storage on the branch, then pull the branch's storage variables:

```bash
# Link your local directory to your Neon project
neon link

# Create a bucket if the branch doesn't have one. Creating a bucket enables Object Storage on the branch.
neon buckets create my-bucket

neon env pull --service object-storage
```

This writes `AWS_ENDPOINT_URL_S3`, `AWS_REGION`, `AWS_ACCESS_KEY_ID`, and `AWS_SECRET_ACCESS_KEY` to your environment file. To issue a dedicated credential for rclone instead, create one with the scopes you need:

```bash
neon credentials create --scope storage:read --scope storage:write --name rclone
```

Run it from a [linked](/docs/cli/link) directory, or pass `--project-id` and `--branch`.

</TabItem>
<TabItem>

In the Neon Console, select your project and branch. To use the branch's current storage credential, click **Connect** at the top of the sidebar and open the **Storage** tab. Set the client selector to **Parameters only** to see all four values:

```text
AWS_ENDPOINT_URL_S3=https://br-cool-darkness-a1b2c3d4.storage.c-1.us-east-2.aws.neon.tech
AWS_ACCESS_KEY_ID=nak_live_...
AWS_SECRET_ACCESS_KEY=nsk_live_...
AWS_REGION=us-east-2
```

To create a dedicated credential with only the scopes you need, open **Settings** > **Credentials**, select **Create credential**, enter a name, and choose `storage:read`, `storage:write`, or both. Copy the secret right away. Get the branch endpoint and region from the **Connect** dialog's **Storage** tab.

The examples below refer to the values as `AWS_ENDPOINT_URL_S3`, `AWS_REGION`, `AWS_ACCESS_KEY_ID`, and `AWS_SECRET_ACCESS_KEY`, so export what you copied under those names.

</TabItem>
</Tabs>

Choose scopes to match how rclone will access the bucket. For what each scope allows in general, see [Read vs write scopes](/docs/storage/authentication#read-vs-write-scopes).

- **`storage:read`**: listing, downloading, `rclone check`, presigned download links, and `--read-only` mounts.
- **`storage:read` and `storage:write`**: `rclone copy`, `rclone sync`, server-side copies between buckets on the same branch, deletes, and read-write mounts.
- **`storage:write`**: upload-only pipelines with `rclone copy`. By default, rclone reads bucket and destination metadata before and after uploading, which needs `storage:read`. For a write-only setup, see the `403 Forbidden` row in [Troubleshooting](#troubleshooting).

## Configure a Neon remote

You can configure rclone using either a `rclone.conf` file or environment variables:

<Tabs labels={["rclone.conf", "rclone config create", "Environment variables"]}>
<TabItem>

Run `rclone config file` to find your config file path (usually `~/.config/rclone/rclone.conf`) and add a `[neon]` section:

```ini filename="~/.config/rclone/rclone.conf"
[neon]
type = s3
provider = Neon
access_key_id = nak_live_...
secret_access_key = nsk_live_...
region = us-east-2
endpoint = https://br-cool-darkness-a1b2c3d4.storage.c-1.us-east-2.aws.neon.tech
```

To keep credentials out of `rclone.conf`, set `env_auth = true` and omit `access_key_id` and `secret_access_key`. rclone then reads `AWS_ACCESS_KEY_ID` and `AWS_SECRET_ACCESS_KEY` from the environment.

</TabItem>
<TabItem>

Load the variables written by `neon env pull` (from `.env` or `.env.local`) and create the remote non-interactively. If you copied the values from the Console, export them under the same names and skip the `source` lines:

```bash shouldWrap
set -a
if [ -f .env ]; then source .env; else source .env.local; fi
set +a

rclone config create neon s3 \
  provider Neon \
  access_key_id "$AWS_ACCESS_KEY_ID" \
  secret_access_key "$AWS_SECRET_ACCESS_KEY" \
  region "$AWS_REGION" \
  endpoint "$AWS_ENDPOINT_URL_S3"
```

</TabItem>
<TabItem>

To run rclone without writing credentials to disk (for CI jobs or switching between Neon branches), define the remote with `RCLONE_CONFIG_NEON_*` environment variables:

```bash shouldWrap
set -a
if [ -f .env ]; then source .env; else source .env.local; fi
set +a

export RCLONE_CONFIG_NEON_TYPE=s3
export RCLONE_CONFIG_NEON_PROVIDER=Neon
export RCLONE_CONFIG_NEON_ACCESS_KEY_ID="$AWS_ACCESS_KEY_ID"
export RCLONE_CONFIG_NEON_SECRET_ACCESS_KEY="$AWS_SECRET_ACCESS_KEY"
export RCLONE_CONFIG_NEON_REGION="$AWS_REGION"
export RCLONE_CONFIG_NEON_ENDPOINT="$AWS_ENDPOINT_URL_S3"
```

</TabItem>
</Tabs>

Verify that rclone can reach your branch by listing its buckets:

```bash
rclone lsd neon:
```

## Core operations

### List buckets and objects

```bash
# List buckets on the branch
rclone lsd neon:

# List objects under a prefix
rclone ls neon:my-bucket/images/

# Show directory structure as a tree
rclone tree neon:my-bucket/images/

# Count objects and total size
rclone size neon:my-bucket
```

### Copy files and directories

`rclone copy` transfers new and changed files without deleting anything in the destination.

```bash shouldWrap
# Upload a local directory to a bucket prefix
rclone copy ./assets neon:my-bucket/assets --progress

# Download a bucket prefix to a local directory
rclone copy neon:my-bucket/assets ./downloads --progress

# Server-side copy between buckets on the same branch (requires storage:read and storage:write)
rclone copy neon:source-bucket/assets neon:dest-bucket/assets --progress
```

### Copy objects from a child branch to its parent

Objects you upload on a child branch stay on that branch (see [Bucket branching](/docs/storage/buckets#bucket-branching)). To get them onto the parent, copy them with rclone.

A credential created on the parent also works on every branch descended from it (see [How branch binding works](/docs/storage/authentication#how-branch-binding-works)), so one parent credential can read the child and write the parent. A credential created on the child can't access the parent. Create the credential on the parent with both scopes:

```bash shouldWrap
neon credentials create --branch <parent-branch> --scope storage:read --scope storage:write --name copy-from-child
```

Define two remotes that use this credential and differ only in endpoint. Get each branch's endpoint from the **Connect** dialog's **Storage** tab on that branch, or with `neon env pull --branch <branch> -e AWS_ENDPOINT_URL_S3`. Then copy the bucket and compare the two sides:

```bash shouldWrap
# Parent credential with the parent branch's endpoint
export RCLONE_CONFIG_PARENT_TYPE=s3
export RCLONE_CONFIG_PARENT_PROVIDER=Neon
export RCLONE_CONFIG_PARENT_ACCESS_KEY_ID="$AWS_ACCESS_KEY_ID"
export RCLONE_CONFIG_PARENT_SECRET_ACCESS_KEY="$AWS_SECRET_ACCESS_KEY"
export RCLONE_CONFIG_PARENT_REGION="$AWS_REGION"
export RCLONE_CONFIG_PARENT_ENDPOINT="https://br-cool-darkness-a1b2c3d4.storage.c-1.us-east-2.aws.neon.tech"

# The same credential with the child branch's endpoint
export RCLONE_CONFIG_CHILD_TYPE=s3
export RCLONE_CONFIG_CHILD_PROVIDER=Neon
export RCLONE_CONFIG_CHILD_ACCESS_KEY_ID="$AWS_ACCESS_KEY_ID"
export RCLONE_CONFIG_CHILD_SECRET_ACCESS_KEY="$AWS_SECRET_ACCESS_KEY"
export RCLONE_CONFIG_CHILD_REGION="$AWS_REGION"
export RCLONE_CONFIG_CHILD_ENDPOINT="https://br-young-sun-e5f6g7h8.storage.c-1.us-east-2.aws.neon.tech"

rclone copy child:my-bucket parent:my-bucket --progress
rclone check child:my-bucket parent:my-bucket
```

Because these are two remotes, rclone downloads each object from the child and uploads it to the parent, so the data passes through the machine running rclone. A server-side `CopyObject` can't copy across branches: on the parent's endpoint, a request whose source exists only on the child returns `NoSuchKey`. `rclone copy` leaves the child's objects in place.

### Sync a directory

<Admonition type="warning">
`rclone sync` makes the destination match the source, including deleting objects in the destination that are missing from the source. Preview every sync with `--dry-run` first.
</Admonition>

```bash shouldWrap
rclone sync ./dist neon:my-bucket/site --dry-run
rclone sync ./dist neon:my-bucket/site --progress
```

### Verify transfers

Compare a local directory against a bucket prefix:

```bash
rclone check ./assets neon:my-bucket/assets
```

A file uploaded in multiple parts by another tool has no MD5 hash to compare, so `rclone check` reports `hashes could not be checked`. Pass `--size-only` to compare those files by size, or `--download` to check their contents:

```bash
# Compare sizes only
rclone check ./large-files neon:my-bucket/large-files --size-only

# Download and compare contents
rclone check ./large-files neon:my-bucket/large-files --download
```

### Generate presigned links

Use `rclone link` to generate a time-limited presigned GET URL for an object in a private bucket:

```bash
rclone link neon:my-bucket/reports/q4.pdf --expire 1h
```

To set a download filename, use `rclone backend link` with the `response-content-disposition` option:

```bash shouldWrap
rclone backend link neon:my-bucket reports/q4.pdf \
  -o expire=1h \
  -o response-content-disposition='attachment; filename="q4-report.pdf"'
```

Presigned URLs can stay valid for up to 7 days, or until the signing credential is revoked, rotated, or expires. See [Presigned URLs](/docs/storage/objects#presigned-urls).

### Delete objects

```bash
# Delete a single object
rclone deletefile neon:my-bucket/images/old.png

# Preview and delete matching objects under a prefix
rclone delete neon:my-bucket/tmp/ --include "*.log" --dry-run
rclone delete neon:my-bucket/tmp/ --include "*.log"

# Delete every object under a prefix
rclone purge neon:my-bucket/tmp/
```

## Migrate buckets from another cloud provider

rclone can copy buckets directly from another cloud provider into Object Storage.

Create the target bucket in Neon before copying, especially if it needs `public_read` access or browser CORS support:

```bash
neon buckets create my-bucket
# Or for public reads:
neon buckets create my-public-bucket --access-level public_read
```

<Admonition type="note">
A bucket created through the S3 API (`rclone mkdir`) is always `private` and has no default CORS rule. See [Access levels](/docs/storage/buckets#access-levels) and [CORS](/docs/storage/s3-compatibility#cors).
</Admonition>

Add your source provider to `rclone.conf` alongside your `[neon]` remote, then copy and verify the objects:

<CodeTabs labels={["From AWS S3", "From Cloudflare R2", "From Google Cloud Storage"]}>

```bash shouldWrap
# Add an [aws] remote to rclone.conf (provider = AWS), then copy to Neon
rclone copy aws:old-bucket neon:my-bucket \
  --fast-list \
  --transfers 8 \
  --progress

# Verify object counts and sizes after the copy finishes
rclone check aws:old-bucket neon:my-bucket --size-only
```

```bash shouldWrap
# Add an [r2] remote to rclone.conf (provider = Cloudflare), then copy to Neon
rclone copy r2:old-bucket neon:my-bucket \
  --fast-list \
  --transfers 8 \
  --progress

# Verify object counts and sizes after the copy finishes
rclone check r2:old-bucket neon:my-bucket --size-only
```

```bash shouldWrap
# Add a [gcs] remote to rclone.conf (type = google cloud storage), then copy to Neon
rclone copy gcs:old-bucket neon:my-bucket \
  --fast-list \
  --transfers 8 \
  --progress

# Verify object counts and sizes after the copy finishes
rclone check gcs:old-bucket neon:my-bucket --size-only
```

</CodeTabs>

For live buckets, run `rclone copy` while your app still writes to the old provider to move the bulk of the data. During your cutover window, run a final `rclone copy` to transfer only the objects created or modified since the initial pass. Use `rclone sync` only if deletions in the source should also delete objects in Neon. Preview it with `--dry-run` first.

Before migrating files larger than 5 GiB, see [Tune multipart uploads and rate limits](#tune-multipart-uploads-and-rate-limits).

## Rehearse destructive syncs on a Neon branch

`--dry-run` lists planned changes but doesn't run them, so it can't show how the real operation behaves against your data. Because [buckets branch with your database](/docs/storage/buckets#bucket-branching) using copy-on-write, you can run the real `rclone sync` or `rclone delete` on an isolated branch and inspect the result. After verifying it, promote the command to your default branch.

<Steps>

## Create and check out a rehearsal branch

```bash
neon checkout rclone-rehearsal --create
```

This creates a branch from your default branch, or from the parent set in [`neon.ts`](/docs/reference/neon-ts). The command writes the new branch's storage variables to an existing `.env` file, or to the `.env.local` file. If your directory has a `neon.ts` that doesn't declare buckets, run `neon env pull --service object-storage` to write the storage variables.

## Point rclone at the rehearsal branch and run the sync

Load the branch's variables from your env file and run the actual `rclone sync`:

```bash shouldWrap
set -a
if [ -f .env ]; then source .env; else source .env.local; fi
set +a

export RCLONE_CONFIG_NEON_TYPE=s3
export RCLONE_CONFIG_NEON_PROVIDER=Neon
export RCLONE_CONFIG_NEON_ACCESS_KEY_ID="$AWS_ACCESS_KEY_ID"
export RCLONE_CONFIG_NEON_SECRET_ACCESS_KEY="$AWS_SECRET_ACCESS_KEY"
export RCLONE_CONFIG_NEON_REGION="$AWS_REGION"
export RCLONE_CONFIG_NEON_ENDPOINT="$AWS_ENDPOINT_URL_S3"

rclone sync ./cleaned-assets neon:my-bucket/assets --progress
rclone check ./cleaned-assets neon:my-bucket/assets --size-only
```

## Verify the branch state

Inspect the bucket on the rehearsal branch with `rclone ls neon:my-bucket/assets` or `rclone size neon:my-bucket/assets`. You can also test your application against the branch. Your default branch is untouched.

If the sync deleted something you wanted to keep, [reset the rehearsal branch back to its parent's current state](/docs/guides/reset-from-parent) and adjust your rclone filters:

```bash
neon branches reset rclone-rehearsal --parent
```

## Promote to your default branch and clean up

Once the branch looks right, switch back to your default branch. Reload the environment variables for that branch, run the verified sync, and remove the temporary branch:

```bash shouldWrap
neon checkout main # Use your default branch name

set -a
if [ -f .env ]; then source .env; else source .env.local; fi
set +a

export RCLONE_CONFIG_NEON_TYPE=s3
export RCLONE_CONFIG_NEON_PROVIDER=Neon
export RCLONE_CONFIG_NEON_ACCESS_KEY_ID="$AWS_ACCESS_KEY_ID"
export RCLONE_CONFIG_NEON_SECRET_ACCESS_KEY="$AWS_SECRET_ACCESS_KEY"
export RCLONE_CONFIG_NEON_REGION="$AWS_REGION"
export RCLONE_CONFIG_NEON_ENDPOINT="$AWS_ENDPOINT_URL_S3"

rclone sync ./cleaned-assets neon:my-bucket/assets --progress
neon branches delete rclone-rehearsal
```

</Steps>

<Admonition type="tip" title="Reusing a parent branch credential">
A credential created on your default branch also works on branches descended from it (see [How branch binding works](/docs/storage/authentication#how-branch-binding-works)). If you keep credentials in `rclone.conf`, point rclone at a child branch with `--s3-endpoint`. For copies between two S3 remotes, use `"neon,endpoint='$AWS_ENDPOINT_URL_S3':my-bucket"` so the endpoint override applies only to the Neon remote.
</Admonition>

## Mount a bucket as a local filesystem

`rclone mount` exposes a Neon bucket as a local directory. Use it to browse objects in a file manager or point local scripts and tools at bucket paths.

Mounting requires a FUSE driver: `fuse3` on Linux, [macFUSE](https://macfuse.io/) on macOS, or [WinFsp](https://winfsp.dev/) on Windows.

```bash shouldWrap
mkdir -p ~/neon-bucket

rclone mount neon:my-bucket ~/neon-bucket \
  --vfs-cache-mode writes \
  --vfs-cache-max-size 1G
```

Choose a `--vfs-cache-mode` based on how your tools access the mount:

- **`writes`**: buffers newly written files locally and uploads them on close, while streaming reads directly from Object Storage. Use this when you mostly upload files or read files sequentially once.
- **`full`**: caches both reads and writes locally up to `--vfs-cache-max-size`. Use this for applications that seek inside files, open the same files repeatedly, or need stronger filesystem semantics. Caching reads locally avoids repeated S3 `GET` requests.

For read-only inspection (paired with a `storage:read` credential), pass `--read-only`:

```bash
rclone mount neon:my-bucket ~/neon-bucket --read-only --vfs-cache-mode full
```

To unmount, press `Ctrl+C` in the terminal running `rclone mount`, or run `fusermount -u ~/neon-bucket` (Linux) or `umount ~/neon-bucket` (macOS).

<Admonition type="note">
Object Storage isn't a POSIX filesystem. Renaming a file over a mount triggers a server-side copy and delete. Empty directories don't persist in S3 once they drop out of rclone's directory cache.
</Admonition>

## Tune multipart uploads and rate limits

Object Storage accepts single-request uploads up to 5 GiB and multipart uploads up to 10 GiB (see [Limits](/docs/storage/overview#limits)). It returns `503 SlowDown` when requests arrive faster than the rate limit. Tune rclone's S3 and concurrency flags for large transfers or migrations:

```bash shouldWrap
rclone copy ./large-exports neon:my-bucket/exports \
  --s3-upload-cutoff 100M \
  --s3-chunk-size 64M \
  --transfers 8 \
  --checkers 8 \
  --tpslimit 10 \
  --low-level-retries 10 \
  --progress
```

| Flag                  | Default   | Purpose                                                                                                                                                            |
| --------------------- | --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `--s3-upload-cutoff`  | `200M`    | File size above which rclone switches to multipart upload. Keep this below Neon's 5 GiB single-request limit.                                                      |
| `--s3-chunk-size`     | `5M`      | Size of each multipart upload part (minimum `5M`). Increasing to `64M` or `128M` cuts down `UploadPart` requests and improves throughput for multi-gigabyte files. |
| `--transfers`         | `4`       | Concurrent file transfers. Reduce this if you hit `503 SlowDown`.                                                                                                  |
| `--checkers`          | `8`       | Concurrent metadata checks during listing and comparison.                                                                                                          |
| `--tpslimit`          | unlimited | Caps HTTP transactions per second to stay within rate limits during bulk migrations.                                                                               |
| `--low-level-retries` | `10`      | Retries transient errors and `503 SlowDown` responses with exponential backoff.                                                                                    |

### Clean up incomplete multipart uploads

If a large transfer is killed abruptly (for example, via `SIGKILL` or a lost machine), its uploaded parts stay in the bucket. Because Object Storage [stores lifecycle rules without running them](/docs/storage/s3-compatibility#known-limitations), abort stale uploads periodically with rclone:

```bash
# List in-progress multipart uploads
rclone backend list-multipart-uploads neon:my-bucket

# Abort incomplete multipart uploads older than 24 hours (default)
rclone cleanup neon:my-bucket

# Or specify a custom age threshold
rclone backend cleanup neon:my-bucket -o max-age=1h
```

## Troubleshooting

| Error                                                                                                           | Cause                                                                                            | Fix                                                                                                                                                                                                                                     |
| --------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `NoSuchBucket`, DNS lookup failure, or TLS certificate mismatch on `<bucket>.br-...`                            | rclone is using virtual-hosted-style URLs                                                        | Use `provider = Neon`, or set `provider = Other` and `force_path_style = true` in your remote configuration.                                                                                                                            |
| `501 Not Implemented`                                                                                           | A canned ACL (`acl = public-read`) or unsupported S3 API call was sent                           | Leave `acl` and `bucket_acl` unset. Set `public_read` when creating the bucket via the Neon Console, CLI, or API. See [S3 compatibility](/docs/storage/s3-compatibility#not-supported).                                                 |
| `400 InvalidURI` or `400 BadRequest`                                                                            | An object key contains control characters, which Neon rejects                                    | Add `Ctl,Del` to the remote's encoding, for example `encoding = Slash,InvalidUtf8,Dot,Ctl,Del`.                                                                                                                                         |
| `403 Forbidden`, `403 AccessDenied`, or `is a file not a directory` on upload with a `storage:write` credential | rclone calls `HeadBucket`, `HeadObject`, or `ListObjectsV2`, which need `storage:read`           | Create the bucket first, then set `no_check_bucket = true`, `no_head = true`, and `no_head_object = true` and use `rclone copy --no-check-dest` for directory copies, or use a credential with both `storage:read` and `storage:write`. |
| `403 InvalidAccessKeyId` or `403 SignatureDoesNotMatch`                                                         | Wrong key, or revoked, rotated, or expired credential                                            | Verify `access_key_id` uses `token_id` (`nak_live_...`) and `secret_access_key` uses `s3_secret_access_key` (`nsk_live_...`). For rotation and expiry, see [Authentication common errors](/docs/storage/authentication#common-errors).  |
| `403 AccessDenied` (on all operations)                                                                          | Credential is missing the required storage scope or wasn't created on this branch or an ancestor | See [Authentication errors](/docs/storage/troubleshooting#authentication-errors) for missing scopes and [Wrong branch](/docs/storage/troubleshooting#403-accessdenied-wrong-branch) for branch lineage.                                 |
| `EntityTooLarge`                                                                                                | Object exceeds 5 GiB (single-request) or 10 GiB (multipart)                                      | Keep `--s3-upload-cutoff` below `5G` so files between 5 GiB and 10 GiB use multipart upload. Objects over 10 GiB aren't supported.                                                                                                      |
| `503 SlowDown`                                                                                                  | Request burst exceeded the rate limit                                                            | Lower `--transfers` and `--checkers`, add `--tpslimit`, and keep `--low-level-retries` enabled. See [Connection and performance errors](/docs/storage/troubleshooting#connection-and-performance-errors).                               |
| `rclone check` reports `hashes could not be checked`                                                            | A file was uploaded in multiple parts by another tool and has no MD5 hash                        | Pass `--size-only` to compare those objects by size. Objects uploaded by rclone include an MD5 hash, so they check without `--size-only`.                                                                                               |

## Next steps

- [S3 compatibility](/docs/storage/s3-compatibility): full list of supported and unsupported S3 operations
- [Buckets](/docs/storage/buckets): access levels, CORS defaults, and bucket branching
- [Objects](/docs/storage/objects): multipart uploads, presigned URLs, and SDK examples
- [Object storage authentication](/docs/storage/authentication): credential scopes, API, branch binding, and rotation

<NeedHelp/>
