---
title: 'Neon Launch vs Cloudflare D1 on Workers Paid: Pricing and Features (2026)'
subtitle: Neon Launch bills compute time with no monthly minimum, and D1 on Workers Paid bills rows read and written from $5 a month. Compare limits, branches, backups, and cost.
author: rishi-raj-jain
excludeFromBlog: true
enableTableOfContents: true
createdAt: '2026-12-16T12:00:00.000Z'
updatedOn: '2026-12-18T07:54:03.577Z'
---

## TL;DR

- Neon Launch bills compute time instead of rows, so write-heavy apps and reports cost less on Neon, and one Neon database can grow past 10 GB, as the [cost examples](#cost-scenarios) show. D1 costs little when queries read a few rows through indexes and your app writes under 50M rows a month.
- Every Neon project brings its own auth, file storage, functions, realtime, usage caps, and branches, so each tenant, user, or agent can get a whole backend. A D1 database holds only the data.
- D1 keeps 30 days of restore history at no extra cost and doesn't charge egress. Cloudflare's SOC 2 certification covers D1 on Workers Paid.
- Pick Neon Launch for write-heavy apps, reports, data past 10 GB, branches, or a backend per tenant. Pick D1 on Workers Paid if your app already runs on Workers and its queries read and write a few rows at a time.

<Admonition type="note">
Plan limits and prices in this guide were checked against the Neon and Cloudflare documentation and pricing pages on December 16, 2026. Confirm the current rates on the [Neon pricing](/pricing) page and on Cloudflare's <a href="https://developers.cloudflare.com/d1/platform/pricing/" target="_blank" rel="nofollow noopener noreferrer">D1 pricing</a> page before you decide.
</Admonition>

Neon Launch and Cloudflare D1 on Workers Paid are the entry-level paid plans you'd move to when an app goes to production. They differ most in what they bill you for, how large one database can grow, and what each database comes with besides the data.

This guide compares the two paid plans feature by feature. For a full comparison beyond the plans, read [Neon vs Cloudflare D1](/guides/neon-vs-cloudflare-d1).

## How is Neon unique?

### 1. You pay for compute time, not for every row

Neon Launch doesn't charge a base fee. You pay [$0.106 per CU-hour](/docs/introduction/plans#price) while your compute runs and $0.35/GB-month for the data you store, and you don't pay separately for reads and writes. A report that scans 1M rows costs only the compute time it takes.

D1 on Workers Paid costs at least $5 a month. It includes 25B rows read and 50M rows written a month, then charges $0.001 per 1M rows read and $1.00 per 1M rows written. Every row a query scans counts as read, every insert, update, and delete counts as written, and <a href="https://developers.cloudflare.com/d1/platform/pricing/" target="_blank" rel="nofollow noopener noreferrer">each index the write changes adds another row written</a>.

### 2. One database that grows past 10 GB

Storage on Neon Launch has no hard limit, and a compute autoscales up to 16 CU (64 GB RAM) while it processes queries from many connections at once ([autoscaling](/docs/introduction/autoscaling)).

**Each D1 database is capped at 10 GB, and Cloudflare says the limit can't be increased.** Each database also <a href="https://developers.cloudflare.com/d1/platform/limits/" target="_blank" rel="nofollow noopener noreferrer">runs one query at a time</a>. An app that outgrows either limit has to split its data across databases, for example one per customer ([What to do when a D1 database reaches 10 GB](/faqs/cloudflare-d1-10-gb-limit)).

### 3. Branches with your production data

Neon Launch includes 10 branches per project, then $1.50 per branch-month. Each branch is a copy-on-write copy of the whole backend, including the database, auth, Object Storage, Functions, and Realtime, so it starts with your production data and is [usually ready in under a second](/docs/introduction/branching). A branch's compute bills only while it runs.

D1 doesn't have branches on any plan. To give a pull request or a teammate a copy, you export the database and import it into a new one, and <a href="https://developers.cloudflare.com/d1/best-practices/import-export-data/" target="_blank" rel="nofollow noopener noreferrer">a running export blocks other requests to the production database</a>.

### 4. Restores you can undo, and snapshots you keep

On Neon Launch, you can restore your production branch to any point in a history window of up to 7 days, at $0.20/GB-month of change history. The restore saves your previous state to a backup branch, and you can query any point in the window without restoring ([instant restore](/docs/postgres/backup-restore/branch-restore)). You can also keep up to 100 manual snapshots and run [backup schedules](/docs/guides/backup-restore) that keep snapshots for up to 35 days.

D1's Time Travel keeps 30 days of history on Workers Paid at no extra cost, which is longer than Launch's 7 days. But a D1 restore overwrites the database in place, and D1 has no snapshots, so keeping a copy for longer than 30 days means <a href="https://developers.cloudflare.com/d1/reference/time-travel/" target="_blank" rel="nofollow noopener noreferrer">exporting the database to R2</a>.

### 5. Auth for 1M users, files, functions, and realtime in the same project

Neon Launch includes [Managed Better Auth](/docs/auth/overview) for up to [1M monthly active users](/docs/introduction/plans). It also includes S3-compatible [Object Storage](/docs/storage/overview) at $0.023/GB-month with no request charges, [Functions](/docs/compute/functions/overview) that can run for 15 minutes before their first byte, and [Realtime](/docs/realtime/overview) subscriptions to SQL queries (beta). All four branch with the database.

D1 is a database. On Cloudflare, files go in R2, code runs in Workers, and WebSocket connections run in <a href="https://developers.cloudflare.com/durable-objects/best-practices/websockets/" target="_blank" rel="nofollow noopener noreferrer">Durable Objects</a>, each billed separately, and user authentication isn't part of D1.

### 6. A whole backend for every tenant, user, or agent

On Neon, a database per tenant is a project, so each tenant gets its own auth users, buckets, functions, and realtime subscriptions alongside its data. You can cap each project's compute, egress, and storage from the API and read its usage to bill that customer ([consumption limits](/docs/guides/consumption-limits), [consumption metrics](/docs/guides/consumption-metrics)). You can also branch a project so an agent can test a change on that tenant's data, users, and files together. Each project gets its own 500 GB of egress a month.

A D1 database holds only the data, so you connect each tenant's R2 buckets, Workers, and Durable Objects to its database yourself.

## Comparing the paid plans feature by feature

### 1. Monthly price and what's billed (#billing)

|                 | Neon Launch                                 | D1 on Workers Paid                                    |
| :-------------- | :------------------------------------------ | :---------------------------------------------------- |
| Monthly minimum | None                                        | $5, which also includes Workers requests and CPU time |
| Compute         | $0.106/CU-hour, only while the compute runs | Not billed, since D1 bills rows instead               |
| Rows read       | Not billed                                  | 25B a month included, then $0.001 per 1M              |
| Rows written    | Not billed                                  | 50M a month included, then $1.00 per 1M               |
| Storage         | $0.35/GB-month                              | 5 GB included, then $0.75/GB-month                    |
| Egress          | 500 GB per project, then $0.09/GB           | Not charged                                           |

On Neon, your bill grows with [how long your compute runs](/docs/introduction/plans) and how much data you store, however many rows each query reads or writes. On D1, it grows with <a href="https://developers.cloudflare.com/d1/platform/pricing/" target="_blank" rel="nofollow noopener noreferrer">every row your queries scan or change</a>. D1's included reads cover plenty of small queries: 25B rows read a month is 250M queries reading 100 rows each. Writes cost more: past the included 50M, every 1M rows written costs $1.00, and each index on a changed column adds rows written.

If your app already runs on Workers Paid, <a href="https://developers.cloudflare.com/workers/platform/pricing/" target="_blank" rel="nofollow noopener noreferrer">the $5 fee</a> is already on your bill, so D1 adds no base fee. D1 also <a href="https://developers.cloudflare.com/d1/platform/pricing/" target="_blank" rel="nofollow noopener noreferrer">doesn't charge for egress</a>. On Neon, each project includes [500 GB of egress a month](/docs/introduction/plans#public-network-transfer), shared across Postgres, Object Storage, and Functions.

### 2. Database size and throughput

|                     | Neon Launch                                                          | D1 on Workers Paid                                                                                        |
| :------------------ | :------------------------------------------------------------------- | :-------------------------------------------------------------------------------------------------------- |
| Largest database    | No hard limit                                                        | **10 GB, and the limit can't be increased**                                                               |
| Storage per account | No hard limit                                                        | 1 TB, which Cloudflare can raise on request                                                               |
| Compute             | Autoscales up to 16 CU (64 GB RAM) without a restart                 | No size to choose                                                                                         |
| Concurrent queries  | Many at once, through up to 10K pooled connections                   | **One at a time per database**                                                                            |
| Read replicas       | Up to 6 per branch, sharing the primary's storage, billed as compute | When turned on, one in each supported region at no extra cost, used through the Sessions API from Workers |

At 1 ms per query, one D1 database handles at most about 1K queries a second, and at 100 ms per query, about 10. When requests arrive faster than that, D1 queues them, and once the queue is full, it returns an "overloaded" error. Each D1 query can also run for <a href="https://developers.cloudflare.com/d1/platform/limits/" target="_blank" rel="nofollow noopener noreferrer">up to 30 seconds and return up to 50 MB</a>. D1's read replicas take read traffic off the primary, but every write still goes to the primary, and replicas work <a href="https://developers.cloudflare.com/d1/best-practices/read-replication/" target="_blank" rel="nofollow noopener noreferrer">only through the Sessions API</a> in a Worker.

A Neon compute handles reads and writes from many connections at once, and you can turn off scale to zero on Launch to keep it always on ([scale to zero](/docs/introduction/scale-to-zero)). Neon [read replicas](/docs/introduction/read-replicas) start in a few seconds and don't add storage, since they read from the same storage as the primary.

### 3. Databases per tenant, user, or agent (#databases)

|                          | Neon Launch                                                         | D1 on Workers Paid                                 |
| :----------------------- | :------------------------------------------------------------------ | :------------------------------------------------- |
| What each one includes   | A database, auth, Object Storage, Functions, Realtime, and branches | The database                                       |
| Included                 | 100 projects, each with up to 500 Postgres databases per branch     | 100K databases                                     |
| More than that           | 1K projects on Scale, and no project limit on the Agent Plan        | $0.10 per database per month, up to 1M per account |
| Cost of an idle database | Storage only                                                        | Storage, plus $0.10 a month after the first 100K   |

Cloudflare built D1 for many small databases, and <a href="https://developers.cloudflare.com/d1/platform/pricing/" target="_blank" rel="nofollow noopener noreferrer">Workers Paid includes 100K of them</a>, so a database per customer adds no database fee until you pass that number. Neon Launch includes 100 projects, and each branch can hold [up to 500 Postgres databases](/docs/manage/databases) sharing its compute. If you're building a platform that gives every user or agent its own project, the [Agent Plan](/docs/introduction/agent-plan) has no project limit and no per-project fee. You apply for it from Scale, and it sponsors the databases of your free-tier users.

### 4. Branches (#branches)

|                           | Neon Launch                                                                   | D1 on Workers Paid                                    |
| :------------------------ | :---------------------------------------------------------------------------- | :---------------------------------------------------- |
| Included                  | 10 per project                                                                | Not available                                         |
| Price                     | $1.50/branch-month after 10, plus compute only while a branch runs            | Not available                                         |
| What a branch starts with | Production data, auth, Object Storage, Functions, and Realtime, copy-on-write | Not available                                         |
| How to get a copy         | Create a branch, usually ready in under a second                              | Export the database and import it into a new database |

A Neon branch [stores only the data it changes](/docs/introduction/plans#storage), so ten preview branches of a 5 GB database don't cost ten times as much. Its compute scales to zero while nobody uses it, and you can set it to expire after a time you choose ([branch expiration](/docs/guides/branch-expiration)). On D1, a copy is a full new database that bills its own storage, and <a href="https://developers.cloudflare.com/d1/best-practices/import-export-data/" target="_blank" rel="nofollow noopener noreferrer">every export you run to create one blocks other requests</a> to the production database until it finishes.

### 5. History retention

|                    | Neon Launch                                                          | D1 on Workers Paid                                             |
| :----------------- | :------------------------------------------------------------------- | :------------------------------------------------------------- |
| Restore window     | Up to 7 days, billed at $0.20/GB-month of change history             | 30 days, included                                              |
| During a restore   | Takes a few seconds, and saves the previous state to a backup branch | Overwrites the database in place and cancels in-flight queries |
| Undo a restore     | Restore from the backup branch                                       | Restore to the bookmark the restore returns                    |
| Query a past state | Yes, without changing the database                                   | No, only a full restore                                        |

D1 keeps <a href="https://developers.cloudflare.com/d1/reference/time-travel/" target="_blank" rel="nofollow noopener noreferrer">more than 4 times as much history</a> on its paid plan, at no extra cost. On Neon Launch, the history window starts at 1 day and goes up to 7 days, and Scale goes up to 30 days ([history window](/docs/postgres/backup-restore/history-window)). A Neon restore keeps the state it replaced, and [time travel queries](/docs/postgres/backup-restore/time-travel-assist) let you read a past state without restoring, for example to find the rows a bad `DELETE` removed and copy them back.

### 6. Snapshots and scheduled backups

|                   | Neon Launch                                                                        | D1 on Workers Paid                                       |
| :---------------- | :--------------------------------------------------------------------------------- | :------------------------------------------------------- |
| Manual snapshots  | Up to 100, kept until you delete them or until the expiration you set              | Not available                                            |
| Scheduled backups | Daily, weekly, or monthly, kept up to 35 days                                      | Not available, since Time Travel covers the last 30 days |
| Long-term copies  | Keep a snapshot as long as you need                                                | Export the database to R2 with Workflows                 |
| Price             | $0.09/GB-month, and each scheduled snapshot after the first bills only its changes | R2 storage for the exported files                        |

A [Neon snapshot](/docs/guides/backup-restore) saves the state of your production branch before a risky migration or a release, and backup schedules take snapshots on the days and at the times you pick. Scheduled snapshots [don't count toward the 100 manual snapshots](/docs/introduction/plans#snapshots). On D1, a copy that outlasts the 30-day window means building an export job with Workflows and storing the files in R2.

### 7. SQL and access

|                         | Neon Launch                                                                                                                      | D1 on Workers Paid                                              |
| :---------------------- | :------------------------------------------------------------------------------------------------------------------------------- | :-------------------------------------------------------------- |
| Engine                  | Postgres 14 to 19                                                                                                                | SQLite's SQL dialect                                            |
| Transactions            | `BEGIN`, `COMMIT`, and savepoints                                                                                                | Only through `batch()`, since `BEGIN` and `COMMIT` are rejected |
| Access control          | Postgres roles and row-level security                                                                                            | No users, roles, or row-level security                          |
| Extensions              | `pgvector`, PostGIS, `pg_cron`, and [more](/docs/extensions/pg-extensions)                                                       | FTS5 full-text search, JSON, and math functions                 |
| Where you query it from | Any Postgres driver, the serverless driver, Hyperdrive, or the [Data API](/docs/data-api/get-started) on Postgres 18 and earlier | A Workers binding, or the REST API                              |

Neon runs [Postgres 14 to 19](/docs/reference/compatibility), so your ORM, migration tool, admin GUI, and extensions work unchanged, and your coding agent already knows how to use them. You can query it from a Worker through [Hyperdrive](/docs/guides/cloudflare-hyperdrive), and from Vercel, a Python service, or a mobile backend with the same connection string. D1 is built to be queried from a Worker through a binding, and Cloudflare describes its REST API as <a href="https://developers.cloudflare.com/d1/best-practices/query-d1/" target="_blank" rel="nofollow noopener noreferrer">a way to create and manage databases</a>.

### 8. Auth, file storage, functions, and realtime

|                            | Neon Launch                                                                                                     | Cloudflare                         |
| :------------------------- | :-------------------------------------------------------------------------------------------------------------- | :--------------------------------- |
| Managed authentication     | Up to 1M MAU per project                                                                                        | Not part of D1                     |
| File storage               | Object Storage at $0.023/GB-month, no request charges                                                           | Separate product (R2)              |
| Functions                  | $0.60/M invocations plus Capacity-Hours, 15 minutes to the first byte                                           | Separate product (Workers)         |
| AI models                  | [AI Gateway](/docs/ai-gateway/overview) with one credential for several providers                               | Separate product                   |
| Realtime                   | [Realtime](/docs/realtime/overview) subscriptions that push query results to clients as the data changes (beta) | Separate product (Durable Objects) |
| Branches with the database | Yes, auth users, files, functions, and realtime                                                                 | D1 has no branches                 |

A preview branch gets its own auth users, files, and function deployment along with its rows ([backend overview](/docs/get-started/backend-overview)). You can test a sign-up flow or an upload without touching production users or files.

<Admonition type="note">
Neon Functions, Object Storage, AI Gateway, and Realtime run in four AWS regions today: US East (Ohio), US East (N. Virginia), Europe (Frankfurt), and Asia Pacific (Singapore). Create your project in one of them to use all four. Realtime also needs Postgres 18 or later.
</Admonition>

### 9. Compliance and security (#compliance)

|                  | Neon Launch                                         | D1 on Workers Paid                                                             |
| :--------------- | :-------------------------------------------------- | :----------------------------------------------------------------------------- |
| SOC 2            | On Scale, which has no monthly minimum              | Covered by Cloudflare's certifications                                         |
| HIPAA            | Self-serve on Scale: accept the BAA in the Console  | Requested through a Cloudflare account team                                    |
| Uptime SLA       | Included on Scale                                   | Workers SLA in Cloudflare's Enterprise terms, which excludes storage bindings  |
| Encryption       | TLS on every connection, AES-256 at rest            | TLS in transit, AES-256 at rest                                                |
| Data location    | You choose the AWS region when you create a project | A location hint, or a jurisdiction (EU, FedRAMP, or US) set when you create it |
| Network controls | IP Allow and Private Networking on Scale            | Queried through Workers bindings or the REST API with a Cloudflare API token   |

D1 is <a href="https://developers.cloudflare.com/d1/reference/data-security/" target="_blank" rel="nofollow noopener noreferrer">covered by Cloudflare's SOC 2 certification</a>, so a Workers Paid account can point a security review at Cloudflare's reports without changing plans. Neon Launch includes protected branches, and Neon's compliance reports come with Scale, which also has no monthly minimum and bills compute at $0.222/CU-hour. Neon has SOC 2 Type 1 and Type 2 reports and is covered by Databricks' ISO 27001 and ISO 27701 certifications ([compliance](/docs/security/compliance)).

HIPAA and the uptime SLA are where the two differ most. On Neon Scale, HIPAA is self-serve: you accept the Business Associate Agreement in the Console and turn it on for each project that stores health data ([HIPAA](/docs/security/hipaa)). The uptime SLA is part of the plan. On Cloudflare, you request HIPAA documentation <a href="https://www.cloudflare.com/trust-hub/compliance-resources/" target="_blank" rel="nofollow noopener noreferrer">through your Cloudflare account team</a>. The Workers SLA is part of Cloudflare's Enterprise terms and <a href="https://www.cloudflare.com/workers-service-level-agreement/" target="_blank" rel="nofollow noopener noreferrer">excludes failures caused by storage bindings</a>, such as D1. If you need to keep data in a specific jurisdiction, D1 lets you pick <a href="https://developers.cloudflare.com/d1/configuration/data-location/" target="_blank" rel="nofollow noopener noreferrer">an EU, FedRAMP, or US jurisdiction</a> when you create a database. A Neon project stays in the AWS region you create it in ([regions](/docs/introduction/regions)).

## How good is each plan for production? (#cost-scenarios)

Here's what a few common use cases look like on each platform, and what you'd pay for them.

### A team chat app with unread counts

Take a chat app for 2K teams of 10 people, who send about 400K messages a day. Every message updates an unread count for each teammate:

| Platform      | Plan         | Monthly total |
| :------------ | :----------- | :------------ |
| Neon          | Launch       | **About $44** |
| Cloudflare D1 | Workers Paid | **About $95** |

<details>
<summary>Curious how each total is calculated?</summary>

- **Assumptions:** each message inserts 1 row, adds 1 index entry for its channel and time, and updates the unread count of 9 teammates, so it writes 11 rows. The database holds 15 GB of messages, channels, and users. Teams work in several time zones, so traffic runs through most of the day.
- **Neon:** the compute averages 0.5 CU around the clock: 0.5 CU × 730 hours = 365 CU-hours × $0.106 = $38.69. Storage is 15 GB × $0.35 = $5.25, and about 1 GB of change history for instant restore is $0.20. Total: about $44, in one database.
- **Cloudflare D1:** 15 GB doesn't fit in one D1 database, so the data is split into a database per team, and the 2K databases fit inside the 100K included. 400K messages × 11 rows × 30 days = 132M rows written a month. The first 50M are included, so (132M − 50M) × $1.00 per 1M = $82. Storage beyond the included 5 GB is (15 − 5) × $0.75 = $7.50. With the $5 Workers Paid minimum, the total is about $95, and every schema change has to run on 2K databases.

</details>

On D1, you could cut the rows written by counting unread messages when a user opens the app instead of storing a count, trading rows written for rows read. On Neon, either design costs only the compute time it uses.

### A B2B app with customer dashboards

Take a B2B SaaS app with 200 customers and 6 GB of data. Each customer has a dashboard that charts their last 12 months of orders, and their teams open it about 20K times a day in total:

| Platform      | Plan         | Monthly total  |
| :------------ | :----------- | :------------- |
| Neon          | Launch       | **About $40**  |
| Cloudflare D1 | Workers Paid | **About $281** |

<details>
<summary>Curious how each total is calculated?</summary>

- **Assumptions:** 20M orders in total, about 100K per customer, indexed by customer and date. Each dashboard load runs 5 aggregate queries (revenue, order count, top products, and so on) over the customer's last 12 months, so each query reads about 100K rows: 500K rows per load. Traffic follows the workday, and nobody uses the app overnight.
- **Neon:** the compute autoscales between 0.25 and 2 CU, averages 1 CU for 12 hours a day, and scales to zero overnight: 1 CU × 12 hours × 30 days = 360 CU-hours × $0.106 = $38.16. Storage is 6 GB × $0.35 = $2.10, and about 1 GB of change history for instant restore is $0.20. Total: about $40.
- **Cloudflare D1:** D1 <a href="https://developers.cloudflare.com/d1/platform/pricing/" target="_blank" rel="nofollow noopener noreferrer">counts every row a query scans as a row read</a>, even when an index narrows the scan. 20K loads × 500K rows × 30 days = 300B rows read a month. The first 25B are included, so (300B − 25B) × $0.001 per 1M = $275. Storage beyond the included 5 GB is (6 − 5) × $0.75 = $0.75. With the $5 Workers Paid minimum, the total is about $281.

</details>

On D1, every row a dashboard query scans adds to the bill, even with good indexes. Caching results or keeping summary tables brings the cost down, but then you have to keep them in sync with the orders. On Neon, the compute time in the total above already covers every query.

### A marketplace with 25 GB of data

Take a marketplace where buyers search and filter listings from every seller, message sellers, and place orders, with 25 GB of data in total:

| Platform      | Plan         | Monthly total                   |
| :------------ | :----------- | :------------------------------ |
| Neon          | Launch       | **About $87**                   |
| Cloudflare D1 | Workers Paid | **Doesn't fit in one database** |

<details>
<summary>Curious how each total is calculated?</summary>

- **Assumptions:** 25 GB of listings, sellers, buyers, messages, and orders. Every search runs across all sellers' listings, so the data can't be split by seller. The compute averages 1 CU around the clock, with peaks of about 4 CU (16 GB RAM).
- **Neon:** the compute autoscales between 0.5 and 4 CU: 1 CU × 730 hours = 730 CU-hours × $0.106 = $77.38. Storage is 25 GB × $0.35 = $8.75, and about 2 GB of change history for instant restore is $0.40. Total: about $87.
- **Cloudflare D1:** one database <a href="https://developers.cloudflare.com/d1/platform/limits/" target="_blank" rel="nofollow noopener noreferrer">holds at most 10 GB</a>, and Cloudflare says the limit can't be increased. Splitting the listings across 3 or more databases means every search queries each one and merges the results in your Worker, and an order for a buyer and a seller in different databases can't commit in one transaction, since a D1 batch runs on one database.

</details>

### A preview environment for every pull request

Take a startup with 6 engineers that opens about 60 pull requests a month. Each one gets a preview environment with a copy of the 3 GB production database, and each preview stays up for 2 days:

| Platform      | Plan         | Monthly cost of the previews |
| :------------ | :----------- | :--------------------------- |
| Neon          | Launch       | **About $5**                 |
| Cloudflare D1 | Workers Paid | **No branches**              |

<details>
<summary>Curious how each total is calculated?</summary>

- **Assumptions:** each preview's compute runs for about 3 hours at 0.25 CU while CI and reviewers use it, and each preview changes about 10 MB of data.
- **Neon:** the previews use 60 × 3 hours × 0.25 CU = 45 CU-hours × $0.106 = $4.77. Each one stores only its changes, about 10 MB for 2 days, which costs about $0.01. About 4 previews exist at a time, inside the 10 branches included per project, for about $5. Each preview starts with a copy of production data, auth users, and files, usually in under a second.
- **Cloudflare D1:** D1 has no branches, so each of the 60 previews needs its own export of production and a new database to import it into. Each preview database is a full copy that bills its own 3 GB of storage while it exists.

</details>

## When to choose Neon Launch vs D1 on Workers Paid

Choose **Neon Launch** if:

- Your app writes a lot of rows, or runs reports and searches that scan large tables.
- Your data could grow past 10 GB and has to stay in one database.
- Your app handles many concurrent writes, like a chat app or a multiplayer game, since a D1 database runs one query at a time.
- You give each customer, user, or agent its own database, and want to cap and bill each one's usage separately.
- You want a preview branch with production data, auth users, and files for every pull request.
- You want restores you can undo, plus snapshots and scheduled backups.
- You want auth, file storage, functions, and realtime in the same project as the database.
- You want Postgres, with your ORM, extensions like `pgvector`, and row-level security.
- You need `BEGIN` and `COMMIT` transactions, which D1 rejects in favor of `batch()`.
- You query the database from more than Workers: Vercel, a Python service, a mobile backend, or a coding agent.

Choose **D1 on Workers Paid** if:

- Your app already runs on Workers Paid, and its $5 fee includes D1's monthly allowances.
- Your queries read a few rows each through indexes, and your app writes fewer than 50M rows a month.
- You want 30 days of point-in-time history included in the price.
- Your app sends a lot of data out of the database, since D1 doesn't charge for egress.
- Your security review needs SOC 2 coverage, and you want it without moving to another plan.
- SQLite covers what you need.

### Recommendations by use case

- **For SaaS apps with frequent schema migrations:** Neon, since each pull request can get a branch with production data to test its migration on, usually ready in under a second.
- **For healthcare apps and enterprise B2B SaaS:** Neon, since Scale adds self-serve HIPAA and an uptime SLA, with no monthly minimum ([compliance](/docs/security/compliance)).
- **For public data APIs on Workers, like weather or sports scores:** D1, since it doesn't charge for egress, however much data the API sends out.
- **For consumer apps:** Neon, since Managed Better Auth covers up to 1M monthly active users per project.
- **For content sites and product catalogs on Workers with readers worldwide:** D1, since its read replicas in each supported region cost nothing extra, and Workers Paid includes 25B rows read a month.
- **For marketplaces and social apps:** Neon, since every user's data stays in one database that can search across all of it and grow past 10 GB.
- **For multi-tenant SaaS and AI app builders:** Neon, since each customer or generated app can get its own project, which comes with its own auth, files, functions, realtime, and usage caps, and the Agent Plan, which you apply for from Scale, has no project limit.
- **For URL shorteners and feature flag services on Workers:** D1, since each lookup reads one row through an index, and Workers Paid includes 25B rows read a month.
- **For chat apps and multiplayer games:** Neon, since one database processes many writes at once instead of one query at a time.

## Frequently asked questions

<Faq>

<FaqItem question="Does the Neon Launch plan have a monthly minimum?">

No. Neon Launch has no base fee, and you pay only for the compute, storage, and services you use. D1 needs the Workers Paid plan, which costs at least $5 a month and also covers your Workers usage.

</FaqItem>

<FaqItem question="How does D1 count rows read and written?">

D1 counts every row a query scans as a row read, even rows it doesn't return. Inserts, updates, and deletes count as rows written, and each index on a changed column adds another one. <a href="https://developers.cloudflare.com/d1/platform/pricing/" target="_blank" rel="nofollow noopener noreferrer">Queries you run from the dashboard or Wrangler</a> count too. Neon doesn't meter rows, so a query costs the compute time it uses.

</FaqItem>

<FaqItem question="What happens when I go past D1's included rows on Workers Paid?">

Your queries keep running, and D1 bills the extra rows at $0.001 per 1M read and $1.00 per 1M written. The included 25B rows read and 50M rows written <a href="https://developers.cloudflare.com/d1/platform/pricing/" target="_blank" rel="nofollow noopener noreferrer">reset on your subscription renewal date</a>. Neon Launch has no included amounts to run out of, since it bills compute and storage from the first unit, and [spending notifications](/docs/introduction/spending-notifications) email you when your monthly charges reach 80% and 100% of a threshold you set.

</FaqItem>

<FaqItem question="Which plan keeps more history?">

D1. Workers Paid includes <a href="https://developers.cloudflare.com/d1/reference/time-travel/" target="_blank" rel="nofollow noopener noreferrer">30 days of Time Travel</a>, while Neon Launch keeps up to 7 days, at $0.20/GB-month of change history, and Neon Scale up to 30. Restoring on D1 replaces the database's current state. On Neon, the state before the restore goes to a backup branch, and time travel queries read a past state with no restore at all.

</FaqItem>

<FaqItem question="How are preview branches billed on Neon Launch?">

Neon Launch includes 10 branches per project, then $1.50 per branch-month, and a branch's compute bills only while it runs. A branch stores only the data it changes. D1 doesn't have branches, so a copy is a new database that you fill from an export.

</FaqItem>

<FaqItem question="Does either plan charge for egress?">

D1 <a href="https://developers.cloudflare.com/d1/platform/pricing/" target="_blank" rel="nofollow noopener noreferrer">doesn't charge for egress</a>. Neon Launch includes 500 GB per project each month, shared by Postgres, Object Storage, and Functions, then $0.09/GB.

</FaqItem>

<FaqItem question="Which plan is cheaper for a write-heavy app?">

It depends on how many rows you write. D1's $5 Workers Paid fee covers 50M rows written a month, counting a row for each index a write changes, and each 1M after that costs $1.00. Neon bills the compute time the writes take instead. A 0.5 CU compute that runs around the clock costs about $39 a month on Neon Launch, and D1's charges pass that at about 84M rows written a month. The chat app above writes 132M rows a month, which costs about $44 on Neon Launch and about $95 on D1.

</FaqItem>

<FaqItem question="Does Hyperdrive cost extra on Workers Paid?">

No. Workers Paid includes [Hyperdrive](/docs/guides/cloudflare-hyperdrive) with <a href="https://developers.cloudflare.com/hyperdrive/platform/pricing/" target="_blank" rel="nofollow noopener noreferrer">no limit on queries</a>, and its connection pooling and query caching add no charge. A Worker that connects to Neon through Hyperdrive costs only its own requests and CPU time on Cloudflare, and the queries bill as compute time on Neon Launch, like any other connection.

</FaqItem>

</Faq>

## Continue the comparison

<DetailIconCards>
<a href="/guides/neon-vs-cloudflare-d1" title="Full comparison" description="Compare Neon and D1 on architecture, limits, branching, and cost" icon="database">Neon vs Cloudflare D1 overview</a>
<a href="/guides/neon-free-plan-vs-cloudflare-d1-workers-free" title="Free plans" description="Compare Neon Free and D1 on Workers Free for prototypes and side projects" icon="code">Neon Free vs D1 on Workers Free</a>
<a href="/faqs/cloudflare-d1-10-gb-limit" title="10 GB limit" description="What to do when a D1 database reaches its 10 GB limit" icon="scale-up">When D1 reaches 10 GB</a>
<a href="/faqs/migrate-cloudflare-d1-to-postgres" title="Migration" description="Move a D1 database to Postgres on Neon, step by step" icon="import">Migrate from D1 to Postgres</a>
</DetailIconCards>

<NeedHelp/>
