---
title: 'Neon Object Storage vs Supabase Storage (2026)'
subtitle: A Supabase Storage alternative for S3-compatible files. Neon Object Storage supports S3 CORS rules and tags and gives each project its own egress allowance. Compare S3 support, keys, branching, and pricing.
author: rishi-raj-jain
excludeFromBlog: true
enableTableOfContents: true
createdAt: '2026-12-09T00:00:00.000Z'
updatedOn: '2026-12-09T17:11:36.340Z'
---

Pick **Neon Object Storage** if you need S3 CORS rules or tags, an egress allowance for each project rather than one for the whole organization, server keys that are read-only or limited to one branch, buckets that branch with your data, or a function trigger on every upload. Pick **Supabase Storage** if your backend already runs on Supabase, if many visitors download the same public files and you want a CDN, or if you need image transformations, files bigger than 10 GiB, or RLS policies for browser access.

<Admonition type="note">
Limits and prices in this guide were checked against the Neon and Supabase documentation and pricing pages on December 9, 2026. Confirm the current rates on the [Neon pricing](/pricing) page and on Supabase's pricing page before you decide.
</Admonition>

Both are S3-compatible file storage that comes with a Postgres backend, for teams that want their files and their data in one place. This guide compares the two across S3 API support, access keys, branching, delivery, egress, pricing, and real-world use cases, so you can get back to building instead of reading S3 compatibility tables. For a comparison of the whole backend, read [Neon vs Supabase](/guides/neon-vs-supabase).

## How is Neon unique?

### 1. More of the S3 API, including CORS rules and tags

Neon Object Storage supports `PutBucketCors`, `GetBucketCors`, and `DeleteBucketCors`, so you can control which origins are allowed to upload from a browser. Buckets that Neon creates start with a default CORS rule that allows all origins, so you can upload from the browser with presigned URLs without configuring anything. It also supports presigned GET and PUT URLs, bucket and object tags, browser form uploads with a presigned POST, and multipart upload ([source](/docs/storage/s3-compatibility)). The AWS CLI, AWS SDKs, and boto3 all work with it.

Supabase's S3 API **doesn't support** `PutBucketCors`, `GetBucketCors`, `DeleteBucketCors`, or tagging. `PutBucketCors` returns `501 Not Implemented`, and the S3 endpoint answers browser preflights from any origin with `Access-Control-Allow-Origin: *`, so **you can't limit which sites can upload from the browser at the bucket level**. `PutBucketTagging` and `PutObjectTagging` also return `501`, and **tags sent with an upload are silently dropped**.

### 2. An egress allowance for every project

Every Neon project has its own allowance for public network transfer: 5 GB a month on Free, and 500 GB a month on Launch and Scale, then $0.09/GB. Functions, Object Storage, and Postgres on the project share the allowance. There's no total for the account ([source](/docs/introduction/plans#public-network-transfer)).

Supabase's egress quota is for the entire organization: 5 GB cached and 5 GB uncached on Free, and 250 GB of each on Pro and Team, then $0.03/GB cached and $0.09/GB uncached. **All projects and preview branches use the same pool**, so you don't get more if you have a project per customer or a second app.

### 3. Read-only or read-write keys, limited to one branch

You can create a Neon credential with `storage:read`, `storage:write`, or both. It only works on the branch it was created on and the branches you create from that branch, and you can give it an expiry, from 1 minute to 365 days from creation ([source](/docs/storage/authentication)). If you have a function that only needs to serve files, you can give it a credential that can't write or delete.

Supabase's S3 access keys **bypass RLS and have full access to all S3 operations on all buckets**. There's no mention of a read-only or single-bucket access key in the docs. To restrict what an S3 client can do, you use session token auth with the user's JWT, which respects RLS.

### 4. Buckets and files that branch with your data

When you create a Neon branch, it has all the objects and buckets from its parent, copy-on-write, so there's no initial copy. Uploads, overwrites, and deletes on the branch only apply to the branch, and the branch's buckets reset with the database if you reset it from the parent ([source](/docs/storage/buckets#bucket-branching)).

A Supabase preview branch **starts without the main project's files**. Including data copies the database but not the storage objects, so you seed test files yourself.

### 5. A function trigger for every upload

A Neon Function can run whenever an object is created in a bucket, optionally under a key prefix, with no glue code ([source](/docs/compute/functions/triggers/object-storage)). Object Storage requests also don't go through your Postgres compute, so uploads and downloads work while the compute is suspended, and they don't wake it ([source](/docs/storage/overview)).

Supabase doesn't have a built-in trigger for Storage. You can add a Database Webhook to the `storage.objects` table, which gets a new row for each upload, to call a function.

## How do they compare in capabilities?

### 1. S3 API support

| Feature                                        | Neon Object Storage                                          | Supabase Storage                                                                        |
| :--------------------------------------------- | :----------------------------------------------------------- | :-------------------------------------------------------------------------------------- |
| **CORS rules**<br/>`PutBucketCors` and friends | Supported, with a default rule on buckets that Neon creates  | **Not supported**: `PutBucketCors` returns `501`, and preflights allow every origin     |
| **Tags**<br/>Bucket and object tagging         | Supported, including tags sent with an upload                | **Not supported**: tagging calls return `501`, and tags sent with an upload are dropped |
| **Presigned GET and PUT**                      | Supported, for up to 7 days                                  | Supported                                                                               |
| **Browser form uploads**<br/>Presigned POST    | Supported                                                    | Supported, though not listed in the S3 compatibility docs                               |
| **Multipart upload**                           | Supported                                                    | Supported                                                                               |
| **ACL and bucket policy writes**               | Not supported; set access with the Neon Console, CLI, or API | Not supported; set access with RLS policies                                             |
| **Lifecycle rules**                            | Stored, but not enforced                                     | Partial: only `NoncurrentVersionExpiration`                                             |
| **Versioning**                                 | Stored, but not enforced                                     | Not supported                                                                           |
| **Event notifications**<br/>SNS and SQS        | Not supported; use a Function Trigger                        | Not supported; use a Database Webhook                                                   |

Both have similar S3 compatibility for the operations that most apps use: presigned URLs, multipart uploads, and reading, writing, listing, copying, and deleting objects ([source](/docs/storage/s3-compatibility)). They're different for tags and CORS rules. If you let browsers upload directly to a bucket, and you want to allow uploads only from your own domain, you'll want to use CORS rules. If you want to tag files with a processing status or customer without a database write, you'll want tags. Neon supports both, and Supabase supports neither.

To use Neon as an S3 bucket from any S3 client, read [How do I get S3-compatible storage without an AWS account?](/faqs/s3-compatible-storage-without-aws-account)

### 2. Access control and keys

| Feature                                                  | Neon Object Storage                                                 | Supabase Storage                                           |
| :------------------------------------------------------- | :------------------------------------------------------------------ | :--------------------------------------------------------- |
| **Server keys**                                          | **Read-only or read-write, limited to one branch**                  | Full access to every bucket, bypassing RLS                 |
| **Key expiry**                                           | 1 minute to 365 days, or never                                      | Not documented                                             |
| **Per-user access**<br/>Each user reads only their files | Your server or function checks the user and creates a presigned URL | RLS policies on `storage.objects`, checked on each request |
| **Public files**                                         | `public_read` buckets, set when you create the bucket               | Public buckets                                             |

On Neon, your server or function checks the user, then signs a presigned URL for one object and one operation. The URL expires, from a few minutes up to 7 days, and the storage key never reaches the browser ([source](/docs/storage/objects#presigned-urls)). A leaked URL exposes one file, and only until it expires.

On Supabase, the browser accesses Storage directly, with the project's public key and the user's JWT. RLS policies on `storage.objects` control what the user can read and upload. The user can't upload anything until you add a policy, but a policy that's too permissive, like one that doesn't check the user's folder, gives them access to all users' files. It also doesn't apply to public bucket URLs and signed URLs when they're used. If you want the browser to access storage without a server in the middle, RLS is a good fit. If you want to keep all your access control logic in your own code, presigned URLs are a good fit. For how this fits with sign-in on each side, read [Auth in Neon vs Supabase](/guides/neon-vs-supabase#auth).

For a walkthrough of private files and presigned URLs on Neon, read [How do I store private user files and share them with expiring links?](/faqs/store-private-user-files-expiring-links)

### 3. Uploads and file sizes

| Feature               | Neon Object Storage                                                             | Supabase Storage                          |
| :-------------------- | :------------------------------------------------------------------------------ | :---------------------------------------- |
| **Largest file**      | 5 GiB in one request, 10 GiB with multipart upload                              | **50 MB on Free**, 500 GB on Pro and Team |
| **Resumable uploads** | S3 multipart upload, with Uppy or any S3 client, or tus through your own server | Built-in tus endpoint, with 6 MiB chunks  |

Neon lets you upload files up to 5 GiB in a single request, and 10 GiB with multipart upload, on every plan, including Free ([source](/docs/storage/overview#limits)). A resumable upload is an S3 multipart upload, so it resumes from the last part that was stored, if the server restarts or the user opens a new tab ([source](/docs/storage/uploads/resumable-uploads)). Supabase Free doesn't let you upload anything bigger than 50 MB. Supabase lets you upload much larger files, up to 500 GB, on paid plans, and has a tus endpoint built in for resumable uploads.

### 4. Delivery and regions

| Feature                   | Neon Object Storage                                       | Supabase Storage                                           |
| :------------------------ | :-------------------------------------------------------- | :--------------------------------------------------------- |
| **CDN**                   | None; put your own CDN in front of a `public_read` bucket | Basic CDN on Free, Smart CDN on Pro and Team               |
| **Image transformations** | Not available                                             | 100 origin images included on Pro and Team, then $5 per 1K |
| **Regions**               | 4 AWS regions today                                       | The project's region, with CDN caching around the world    |

Neon only stores objects in your project's region, and serves them from there ([source](/docs/storage/overview#limits)). Supabase uses a CDN to cache objects. On Pro, Smart CDN will clear the cache within about 60 seconds of a change to a file.

### 5. Branches (#preview-environments)

| Feature                   | Neon Object Storage                                      | Supabase Storage                                                |
| :------------------------ | :------------------------------------------------------- | :-------------------------------------------------------------- |
| **Files on a new branch** | Every bucket and object from the parent, copied on write | **No storage objects**; including data copies only the database |
| **Writes on a branch**    | Stay on that branch                                      | Stay on that branch                                             |

Because a Neon branch starts with your production files and keeps its writes to itself ([source](/docs/storage/buckets#bucket-branching)), it helps when you:

- Test a migration that renames or moves files and updates the rows that point to them.
- Run a cleanup script, or let an AI agent delete files, before either touches production.
- Reproduce a bug report against the file that caused it.
- Check a new thumbnail or processing step on real uploads in a preview deployment.

On Supabase, each of these needs test files first. For how the rest of the backend branches, read [Branching in Neon vs Supabase](/guides/neon-vs-supabase#branching).

For how other object stores handle branches, read [What is the best object storage that branches with your Postgres database?](/faqs/best-object-storage-branches-with-postgres)

### 6. Event triggers

| Feature                              | Neon Object Storage                                        | Supabase Storage                                  |
| :----------------------------------- | :--------------------------------------------------------- | :------------------------------------------------ |
| **Run a function on upload**         | Native `storage_object_created` trigger, with a key prefix | A Database Webhook on the `storage.objects` table |
| **Works while the database is idle** | Yes, and storage requests don't wake the compute           | The webhook runs from your database               |

On Neon, one CLI command sets it up ([source](/docs/compute/functions/triggers/object-storage)):

```bash
neon triggers create --function-slug onupload --name tag-uploads --bucket my-bucket --prefix 'uploads/'
```

The trigger runs your function in the same region as the bucket, with the storage credentials injected, and Neon retries a failed run for up to 72 hours ([source](/docs/compute/functions/triggers/overview#delivery-and-retries)). That helps when you:

- Generate thumbnails or previews for each uploaded image.
- Tag uploaded images with a vision model on [AI Gateway](/docs/ai-gateway/overview) and save the tags to Postgres.
- Parse an uploaded CSV or PDF and write its rows to Postgres.
- Check each upload's type and size before your app shows it.

For other ways to process uploads, read [What is the best way to run code automatically when a file is uploaded?](/faqs/run-code-when-file-uploaded)

### 7. Egress

| Feature                         | Neon Object Storage                        | Supabase Storage                                                                                       |
| :------------------------------ | :----------------------------------------- | :----------------------------------------------------------------------------------------------------- |
| **Where the allowance applies** | **Each project**                           | **The whole organization**                                                                             |
| **Free**                        | 5 GB per project                           | 5 GB uncached and 5 GB cached                                                                          |
| **Paid plans**                  | 500 GB per project on Launch and Scale     | 250 GB uncached and 250 GB cached on Pro and Team                                                      |
| **Beyond the allowance**        | $0.09/GB                                   | $0.09/GB uncached, $0.03/GB cached                                                                     |
| **Shared with**                 | Postgres and Functions in the same project | The database, Auth, Edge Functions, Realtime, and every project and preview branch in the organization |
| **CDN-cached egress**           | No CDN                                     | Served from Supabase's CDN at the cached rate                                                          |

Because each Neon project has its own allowance, it helps when you:

- Give each customer, app, or environment its own project, since each one gets its own 500 GB on paid plans.
- Host apps for several clients, so one busy app doesn't use up the others' allowance.
- Run side projects on Free, each with its own 5 GB a month.

Supabase's CDN-cached egress costs $0.03/GB, a third of the uncached rate, so public files that many visitors download again and again cost less on Supabase. For egress on each plan, see the [Free](/guides/neon-vs-supabase-free-plan#9-egress), [Launch vs Pro](/guides/neon-launch-plan-vs-supabase-pro-plan#11-public-network-transfer-egress), and [Scale vs Team](/guides/neon-scale-plan-vs-supabase-team-plan#16-egress) comparisons.

For worked egress examples, read [Is egress cheaper on Neon than on Supabase?](/faqs/is-egress-cheaper-neon-than-supabase), and for what happens at the limit, read [What happens when I go over my egress quota on Supabase, and how does Neon handle it?](/faqs/exceed-egress-quota-supabase-vs-neon)

## How much does Neon Object Storage cost compared to Supabase Storage? (#cost-examples)

First, the free plans differ:

| Free usage per month | Neon Free                       | Supabase Free                                   |
| :------------------- | :------------------------------ | :---------------------------------------------- |
| Storage              | 5 GB per project                | 1 GB per organization                           |
| Egress               | 5 GB per project                | 5 GB uncached and 5 GB cached, per organization |
| Largest file         | 5 GiB, or 10 GiB with multipart | 50 MB                                           |
| Projects             | 100                             | 2 active, paused after a week of inactivity     |

Beyond the free plans, Neon Launch has no monthly minimum and bills only for what you use, with storage at $0.023/GB-month and no per-request charges ([source](/docs/introduction/plans)). Supabase Pro costs $25 a month, which includes 100 GB of storage, then $0.0213/GB-month, 250 GB each of uncached and cached egress, and $10 of compute credit for one project. For the object storage limits on each plan, read [Neon Free vs Supabase Free](/guides/neon-vs-supabase-free-plan#7-object-storage), [Neon Launch vs Supabase Pro](/guides/neon-launch-plan-vs-supabase-pro-plan#8-object-storage), and [Neon Scale vs Supabase Team](/guides/neon-scale-plan-vs-supabase-team-plan#13-object-storage).

Here are four real-world use cases. They use the same database: 0.25 CU (1 GB of RAM) on Neon and the Micro instance (1 GB of RAM) on Supabase Pro. They also use the cheapest plan on each side that can run the app.

| Use case, stage                                        | Neon                | Supabase     | What decides it                                                     |
| :----------------------------------------------------- | :------------------ | :----------- | :------------------------------------------------------------------ |
| User-uploaded photos, indie side project               | Free, **$0**        | Pro, $25     | 3 GB of files, more than Supabase Free's 1 GB                       |
| Files for each customer, multi-tenant B2B SaaS         | Launch, **$143.40** | Pro, $375.30 | 20 projects, each with its own egress allowance on Neon             |
| Document uploads from the browser, B2B app             | Launch, **$21.20**  | Pro, $25     | No plan fee on Neon Launch, against Supabase Pro's $25              |
| Millions of scanned receipts, growth-stage expense app | Launch, **$44.10**  | Pro, $60.05  | 400 GB of egress inside Neon's 500 GB, and no file rows in Postgres |

**User-uploaded photos, indie side project:** 3 GB of photos, 4 GB of egress a month, 500 MB of Postgres

|           | Neon Free | Supabase Pro |
| :-------- | :-------- | :----------- |
| Storage   | $0        | $0           |
| Egress    | $0        | $0           |
| Database  | $0        | $0           |
| Plan fee  | $0        | $25          |
| **Total** | **$0**    | **$25**      |

<details>
<summary>Curious how each total is calculated?</summary>

- **Workload:** a photo-sharing side project stores 3 GB of user photos and sends about 4 GB of them to visitors each month. The database holds 500 MB and is active about 10 hours a day.
- **Neon Free:** 3 GB fits inside 5 GB of Object Storage per project, and 4 GB fits inside the project's 5 GB of egress. The database runs about 300 hours × 0.25 CU = 75 CU-hours, inside 100, and 500 MB fits inside 1 GB.
- **Why not Supabase Free:** 3 GB is more than its 1 GB of storage.
- **Supabase Pro:** 3 GB fits inside 100 GB, 4 GB fits inside the 250 GB egress quota, and the $10 compute credit covers the Micro instance, so the cost is the $25 plan fee.

</details>

**Files for each customer, multi-tenant B2B SaaS:** 20 customer projects, each with 20 GB of files, 100 GB of egress a month, and 1 GB of Postgres

|           | Neon Launch | Supabase Pro |
| :-------- | :---------- | :----------- |
| Storage   | $9.20       | $6.39        |
| Egress    | $0          | $157.50      |
| Database  | $134.20     | $186.41      |
| Plan fee  | $0          | $25          |
| **Total** | **$143.40** | **$375.30**  |

<details>
<summary>Curious how each total is calculated?</summary>

- **Workload:** a B2B SaaS gives each of its 20 customers their own project, with 20 GB of private files, 100 GB of downloads a month, and a 1 GB database that's active about 8 hours a day. The files are private and checked per user, so this assumes they're served as uncached egress.
- **Neon Launch:** each project costs 20 GB × $0.023 = $0.46 of storage, and its 100 GB of egress fits inside its own 500 GB. Its database runs 240 hours × 0.25 CU = 60 CU-hours × $0.106 = $6.36, plus 1 GB × $0.35 = $0.35, for $6.71. Across 20 projects, that's $9.20 of storage and $134.20 of database, for $143.40.
- **Supabase Pro:** the organization shares one quota. Storage beyond 100 GB is 300 GB × $0.0213 = $6.39. Uncached egress beyond 250 GB is 1.75K GB × $0.09 = $157.50. The $10 compute credit covers the first project's Micro instance, and the other 19 cost $0.01344 an hour each, about $186.41 ([how project fees compare](/guides/neon-launch-plan-vs-supabase-pro-plan#projects-per-organization)).

</details>

**Document uploads from the browser, B2B app:** 50 GB of documents, 100 GB of egress a month, 2 GB of Postgres, traffic around the clock

|           | Neon Launch | Supabase Pro |
| :-------- | :---------- | :----------- |
| Storage   | $1.15       | $0           |
| Egress    | $0          | $0           |
| Database  | $20.05      | $0           |
| Plan fee  | $0          | $25          |
| **Total** | **$21.20**  | **$25**      |

<details>
<summary>Curious how each total is calculated?</summary>

- **Workload:** a B2B app lets users upload contracts and invoices directly from the browser, and limits uploads to its own domain with a CORS rule. It stores 50 GB, sends 100 GB of downloads a month, and has customers in several time zones, so the database never sits idle. It holds 2 GB.
- **Why not the free plans:** 50 GB is more than Neon Free's 5 GB and Supabase Free's 1 GB.
- **Neon Launch:** 50 GB × $0.023 = $1.15 of storage, and 100 GB of egress fits inside the project's 500 GB. The database runs 730 hours × 0.25 CU = 182.5 CU-hours × $0.106 = $19.35, plus 2 GB × $0.35 = $0.70 of storage, for $20.05. The CORS rule is a `PutBucketCors` call.
- **Supabase Pro:** 50 GB fits inside 100 GB, and 100 GB fits inside the 250 GB egress quota, so the cost is the $25 plan fee. Without CORS rules on Supabase's S3 API, you'd control browser uploads with RLS policies or signed upload URLs instead.

</details>

**Millions of scanned receipts, growth-stage expense app:** 10M receipts (1 TB), 400 GB of egress a month, 5 GB of Postgres

|           | Neon Launch | Supabase Pro |
| :-------- | :---------- | :----------- |
| Storage   | $23.00      | $19.17       |
| Egress    | $0          | $13.50       |
| Database  | $21.10      | $2.38        |
| Plan fee  | $0          | $25          |
| **Total** | **$44.10**  | **$60.05**   |

<details>
<summary>Curious how each total is calculated?</summary>

- **Workload:** an expense app stores 10M scanned receipts and invoices, about 100 KB each, for 1 TB in total. Users open about 400 GB of them a month. The files are private and checked per user, so this assumes they're served as uncached egress. Users are in several time zones, so the database never sits idle, and the app's own tables hold 5 GB.
- **Neon Launch:** 1K GB × $0.023 = $23 of storage, and 400 GB of egress fits inside the project's 500 GB. Uploads don't add rows to your Postgres, so the database stays at 5 GB. It runs 730 hours × 0.25 CU = 182.5 CU-hours × $0.106 = $19.35, plus 5 GB × $0.35 = $1.75 of storage, for $21.10.
- **Supabase Pro:** storage beyond 100 GB is 900 GB × $0.0213 = $19.17. Uncached egress beyond 250 GB is 150 GB × $0.09 = $13.50. Each file also gets a row in `storage.objects` in your Postgres, about 1.75 KB per file counting the table's indexes, so 10M files add about 17.5 GB to the 5 GB database. The disk grows by 50% each time it's 90% full, from 8 GB to 12, 18, and then 27 GB, and the 19 GB beyond the included 8 GB costs 19 × $0.125 = $2.38. The $10 compute credit covers the Micro instance.

</details>

The egress for Functions and Postgres isn't included in these totals. It uses the same allowance on Neon and the same quota on Supabase.

## When to choose Neon Object Storage vs Supabase Storage

Choose **Neon Object Storage** if:

- Your tools set CORS rules or tags through the S3 API, or you need to restrict browser uploads to your domain.
- You have a project per app, environment, or customer, and you need each to have its own egress allowance.
- You need keys for your server that expire, are restricted to a branch, or are read-only.
- You need to test your delete and upload flows on a branch that has a copy of your production files.
- You want to trigger a function when files are uploaded, without a database webhook.
- You want 5 GB of free storage per project, rather than 1 GB per organization.

Choose **Supabase Storage** if:

- You already use Supabase for your backend.
- Many people visit your app and see the same public files, and you want a CDN with $0.03/GB for cached egress.
- You need image transformations like resizing images on the fly.
- You need to store files that are bigger than 10 GiB.
- You want each signed-in user to access their files from the browser with RLS policies.
- You want a built-in tus endpoint for resumable uploads.

## Frequently asked questions

<Faq>

<FaqItem question="Is Neon Object Storage S3-compatible?">

Yes. The AWS SDKs, boto3, and AWS CLI all work with it. It has bucket and object operations, presigned URLs, multipart upload, tags, CORS rules, and browser form uploads ([source](/docs/storage/s3-compatibility)). It only supports path-style addressing, so you need to set `forcePathStyle: true` if you're using the AWS SDK for JavaScript.

</FaqItem>

<FaqItem question="Does Supabase Storage support CORS rules?">

Not through its S3 API. Supabase lists `PutBucketCors`, `DeleteBucketCors`, and `GetBucketCors` as not supported. `PutBucketCors` returns `501`, and the S3 endpoint accepts browser requests from every origin. Neon Object Storage supports all three, and buckets that it creates have a default rule that you can change.

</FaqItem>

<FaqItem question="How is egress billed on Neon and Supabase?">

On Neon, each project has its own allowance, used by Functions, Object Storage, and Postgres: 500 GB on Launch and Scale, and 5 GB a month on Free, then $0.09/GB. Supabase has a single quota for the organization: 250 GB each of cached and uncached egress on Pro and Team, then $0.03/GB cached and $0.09/GB uncached.

</FaqItem>

<FaqItem question="Does Neon Object Storage have a CDN?">

No. Objects are served from the region your project is in, where they're stored. You can put your own CDN in front of a `public_read` bucket if you want to serve public files with low latency to users around the world ([source](/docs/storage/overview#limits)).

</FaqItem>

<FaqItem question="Do files branch with the database?">

On Neon, yes. A branch has its parent's objects and buckets, copy-on-write, and its files reset when you reset the branch ([source](/docs/storage/buckets#bucket-branching)). A preview branch on Supabase doesn't have any storage objects. Including data copies the database, not the files.

</FaqItem>

<FaqItem question="Can I control access per user?">

Yes, on both. On Supabase, you can use RLS policies on `storage.objects` to control what a signed-in user can read and upload. On Neon, you can have your function or server verify the user and create a presigned URL for the file, so the browser never has a storage key.

</FaqItem>

<FaqItem question="Which is cheaper, Neon Object Storage or Supabase Storage?">

It depends on your workload. Neon tends to be cheaper for small apps, apps with a project per customer, and apps that wouldn't reach Supabase Pro's $25 minimum, since there's no plan fee and each Neon project has its own egress allowance. Supabase tends to be cheaper for public files served to a large audience, because its CDN serves cached egress at $0.03/GB. See the [cost examples](#cost-examples).

</FaqItem>

</Faq>

## Continue the comparison

<DetailIconCards>
<a href="/guides/neon-vs-supabase" title="Backend comparison" description="Compare the two backends service by service" icon="database">Neon vs Supabase overview</a>
<a href="/guides/neon-vs-supabase-free-plan" title="Prototyping and vibe coding" description="Compare the free plans for prototypes, side projects, and AI-assisted development" icon="code">Stage 1: Prototyping</a>
<a href="/guides/neon-launch-plan-vs-supabase-pro-plan" title="MVP and startup" description="Compare the Neon Launch and Supabase Pro plans for an app with real users" icon="wallet">Stage 2: MVP and startup</a>
<a href="/guides/neon-scale-plan-vs-supabase-team-plan" title="Scaling a business" description="Compare capacity, compliance, recovery, and read scaling" icon="scale-up">Stage 3: Scaling</a>
</DetailIconCards>

<NeedHelp/>
