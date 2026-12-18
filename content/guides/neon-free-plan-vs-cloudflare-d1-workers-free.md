---
title: 'Neon Free vs Cloudflare D1 on Workers Free: Which Gives You More? (2026)'
subtitle: Neon Free includes 100 Postgres projects with monthly allowances, and D1 on Workers Free allows 10 SQLite databases with daily row limits. Compare storage, limits, branches, and backups.
author: rishi-raj-jain
excludeFromBlog: true
enableTableOfContents: true
createdAt: '2026-12-16T00:00:00.000Z'
updatedOn: '2026-12-18T07:54:03.577Z'
---

## TL;DR

- Neon Free gives each of its 100 projects a monthly allowance of its own, so one busy app doesn't affect the others. D1 on Workers Free shares its daily row limits across the 10 databases in your account. Once you pass them, every D1 query fails until 00:00 UTC.
- Every Neon project is a whole backend. It comes with auth, file storage, functions, realtime, and 10 branches, so each prototype, tenant, or agent experiment can get one.
- D1 keeps 7 days of restore history and doesn't charge egress. It suits small Workers apps whose queries read a few rows at a time.
- Pick Neon Free for Postgres, more and larger databases, branches, or a backend per prototype or tenant. Pick D1 on Workers Free for a small app that already runs on Workers.

<Admonition type="note">
Plan limits in this guide were checked against the Neon and Cloudflare documentation and pricing pages on December 16, 2026. Confirm the current limits on the [Neon pricing](/pricing) page and on Cloudflare's <a href="https://developers.cloudflare.com/d1/platform/pricing/" target="_blank" rel="nofollow noopener noreferrer">D1 pricing</a> page before you decide.
</Admonition>

Neon and D1 both give you a serverless SQL database for free, with no compute bill while nobody queries the database. They differ on the engine underneath (Postgres on Neon and SQLite on D1), the number and size of databases, how the usage limits reset, whether you can branch, and whether you can undo a mistake without overwriting the database.

This guide compares the two free plans feature by feature. For a full comparison beyond the free plans, read [Neon vs Cloudflare D1](/guides/neon-vs-cloudflare-d1).

## How is Neon unique?

### 1. 100 projects with 1 GB each

Neon Free includes 100 projects, each with [1 GB of Postgres storage](/docs/introduction/plans#storage), up to 20 GB across all your projects. After 5 minutes of inactivity, a project's compute [scales to zero](/docs/introduction/scale-to-zero), and it wakes within a few hundred milliseconds on the next query.

D1 on the Workers Free plan allows <a href="https://developers.cloudflare.com/d1/platform/limits/" target="_blank" rel="nofollow noopener noreferrer">10 databases of up to 500 MB each</a>, with 5 GB of storage in total. An eleventh app, or a database that passes 500 MB, needs <a href="https://developers.cloudflare.com/d1/platform/pricing/" target="_blank" rel="nofollow noopener noreferrer">the Workers Paid plan at $5 a month</a>.

### 2. Monthly allowances per project instead of daily limits per account

Neon Free gives each project [its own monthly allowance](/docs/introduction/plans) of 100 CU-hours of compute, 5 GB of egress, 5 GB of Object Storage, and 1M function invocations. Neon doesn't meter rows, so a query costs the compute time it uses, however many rows it reads or writes. A busy project uses its own allowance and doesn't affect your other projects.

D1 on Workers Free meters rows instead, with 5M rows read and 100K rows written a day, shared by every database in your account. A row counts when a query scans it, not only when the query returns it, and an index on a changed column adds another row written. Once your account passes either limit, <a href="https://developers.cloudflare.com/d1/platform/pricing/" target="_blank" rel="nofollow noopener noreferrer">D1 queries fail until the limits reset at 00:00 UTC</a>, so one busy database can stop queries to the other nine for the rest of the day.

### 3. Postgres, with roles, extensions, and any driver

Neon's database is [Lakebase Postgres](/docs/introduction/architecture-overview), which runs [Postgres 14 to 19](/docs/reference/compatibility), so your ORM, migration tool, `psql`, and extensions like [`pgvector`](/docs/extensions/pgvector) work as they do on any Postgres. You can connect from a Cloudflare Worker through [Hyperdrive](/docs/guides/cloudflare-hyperdrive) or the [serverless driver](/docs/serverless/serverless-driver), and from Vercel, a Python script, or your laptop with the same connection string.

D1 uses SQLite's SQL dialect, and apps query it through a Workers binding. Cloudflare describes D1's REST API as <a href="https://developers.cloudflare.com/d1/best-practices/query-d1/" target="_blank" rel="nofollow noopener noreferrer">a way to create and manage databases</a>, so app traffic goes through a Worker. SQLite has no users, roles, or row-level security, D1 rejects `BEGIN` and `COMMIT` <a href="https://developers.cloudflare.com/d1/sql-api/sql-statements/" target="_blank" rel="nofollow noopener noreferrer">in favor of batched statements</a>, and Postgres extensions aren't available.

### 4. Branches, and a restore that keeps the previous state

Neon Free includes 10 branches per project. A branch is a copy-on-write copy of your whole backend, including the database, auth users, files, and functions, and it's usually ready in under a second ([branching](/docs/introduction/branching)). An AI agent or a preview deployment can work on a copy of your data without changing production. If a migration goes wrong, you can restore your production branch to any point in the last 6 hours, and Neon saves the state before the restore to a backup branch, so you can undo it ([instant restore](/docs/postgres/backup-restore/branch-restore)).

D1 doesn't have branches. Its Time Travel keeps 7 days of history on the Free plan, which is longer than Neon Free's 6 hours, but <a href="https://developers.cloudflare.com/d1/reference/time-travel/" target="_blank" rel="nofollow noopener noreferrer">a restore overwrites the database in place</a> and cancels the queries running at the time. To get a copy of a D1 database, you export it and import it into a new one, and <a href="https://developers.cloudflare.com/d1/best-practices/import-export-data/" target="_blank" rel="nofollow noopener noreferrer">a running export blocks other requests to the database</a>.

### 5. Auth, file storage, functions, and realtime in every project

Each Neon Free project also includes [Managed Better Auth](/docs/auth/overview) for up to [60K monthly active users](/docs/introduction/plans), 5 GB of S3-compatible [Object Storage](/docs/storage/overview), 1M [Functions](/docs/compute/functions/overview) invocations a month, and [Realtime](/docs/realtime/overview) subscriptions to SQL queries (beta). All of it branches with the database, so one project can be the whole backend for a prototype, a tenant, or an agent experiment.

D1 is a database. On Cloudflare, files go in R2, code runs in Workers, and WebSocket connections run in <a href="https://developers.cloudflare.com/durable-objects/best-practices/websockets/" target="_blank" rel="nofollow noopener noreferrer">Durable Objects</a>, each a separate product with its own free allowance. User authentication isn't part of D1.

## Neon Free vs D1 on Workers Free at a glance

| Feature                | Neon Free                                                                     | D1 on Workers Free                                                 |
| :--------------------- | :---------------------------------------------------------------------------- | :----------------------------------------------------------------- |
| Monthly price          | $0                                                                            | $0                                                                 |
| Engine                 | Postgres 14 to 19                                                             | SQLite's SQL dialect                                               |
| Databases              | 100 projects                                                                  | 10 databases                                                       |
| Database storage       | 1 GB per project, 20 GB in total                                              | 500 MB per database, 5 GB in total                                 |
| Usage limits           | 100 CU-hours of compute per project, per month                                | 5M rows read and 100K rows written per day, per account            |
| Database compute       | Autoscales up to 2 CU (8 GB RAM), scales to zero after 5 minutes              | One query at a time per database, not billed when idle             |
| Branches               | 10 per project                                                                | Not available                                                      |
| History retention      | Restore to any point in the last 6 hours, 1 manual snapshot                   | Restore to any minute in the last 7 days, overwriting the database |
| Egress                 | 5 GB per project                                                              | Not charged                                                        |
| Managed authentication | 60K MAU per project                                                           | Not part of D1                                                     |
| Object storage         | 5 GB per project, files up to 5 GiB                                           | Separate product (R2)                                              |
| Functions              | 1M invocations per project, 15 minutes to the first byte, 2,048 MiB of memory | Separate product (Workers)                                         |
| Realtime               | SQL query subscriptions (beta)                                                | Separate product (Durable Objects)                                 |

Sources: [Neon plans](/docs/introduction/plans), [Neon autoscaling](/docs/introduction/autoscaling), [Neon Functions limits](/docs/compute/functions/reference/runtime-limits), [Neon Object Storage limits](/docs/storage/overview#limits).

## Comparing the free plans feature by feature

### 1. Databases and storage

|                     | Neon Free                                                          | D1 on Workers Free                                                           |
| :------------------ | :----------------------------------------------------------------- | :--------------------------------------------------------------------------- |
| Databases           | 100 projects, each with its own branches                           | 10 databases                                                                 |
| Largest database    | 1 GB                                                               | 500 MB                                                                       |
| Across your account | 20 GB                                                              | 5 GB                                                                         |
| When storage fills  | Inserts, updates, and deletes fail until you free space or upgrade | Inserts, new tables, and new indexes fail until you delete data or databases |

A project on Neon Free gets twice the storage of a D1 database on Workers Free, and 4 times as much across your account, so every app, customer, or agent experiment can have its own project.

### 2. Usage limits (#usage-limits)

|                | Neon Free                                                         | D1 on Workers Free                                               |
| :------------- | :---------------------------------------------------------------- | :--------------------------------------------------------------- |
| What's metered | Compute time: 100 CU-hours per project                            | Rows: 5M read and 100K written                                   |
| Period         | Monthly                                                           | Daily, reset at 00:00 UTC                                        |
| Scope          | Each project separately                                           | Your whole account                                               |
| What counts    | The time a compute runs                                           | Every row a query scans, and every row and index entry it writes |
| At the limit   | That project's compute is suspended until the next billing period | Every D1 query in the account fails until the reset              |

100 CU-hours run a 0.25 CU compute (about 1 GB of RAM) [for 400 hours a month](/docs/introduction/plans#compute), and a suspended compute doesn't use any. If a project uses up its allowance, it stays suspended until the next month, while your other projects keep running. To restore it sooner, you can upgrade to Launch, which has no monthly minimum.

D1's daily limits leave room for apps whose queries read a few rows each: 5M rows a day covers 50K queries that read 100 rows each. They run out quickly for queries that scan tables, such as reports, searches on unindexed columns, or `COUNT(*)` on a large table, and for apps that write in bulk, such as imports, logs, or scheduled syncs. Queries you run from the Cloudflare dashboard or Wrangler <a href="https://developers.cloudflare.com/d1/platform/pricing/" target="_blank" rel="nofollow noopener noreferrer">count toward the same limits</a>.

### 3. Compute and concurrency

|                      | Neon Free                                                               | D1 on Workers Free                   |
| :------------------- | :---------------------------------------------------------------------- | :----------------------------------- |
| Compute size         | Autoscales up to 2 CU (8 GB RAM)                                        | No size to choose                    |
| Concurrent queries   | Many at once, through up to 10K pooled connections                      | One at a time per database           |
| When the app is idle | Scales to zero after 5 minutes, and wakes in a few hundred milliseconds | Not billed when there are no queries |

One Neon compute handles queries from many connections at once, and it scales up to 8 GB of RAM when load arrives ([autoscaling](/docs/introduction/autoscaling)). Neon Free also includes up to 3 [read replicas](/docs/introduction/read-replicas) per project, which read from the same storage as the primary, so they start in a few seconds and don't add storage.

A D1 database runs one query at a time, so its throughput depends on how long each query takes. At 1 ms per query, it handles at most about 1K queries a second. When requests arrive faster than that, D1 queues them, and once the queue is full, it returns an "overloaded" error. Each D1 query can run for <a href="https://developers.cloudflare.com/d1/platform/limits/" target="_blank" rel="nofollow noopener noreferrer">up to 30 seconds</a>.

### 4. SQL and access control

|                         | Neon Free                                                                                                                        | D1 on Workers Free                                              |
| :---------------------- | :------------------------------------------------------------------------------------------------------------------------------- | :-------------------------------------------------------------- |
| Engine                  | Postgres 14 to 19                                                                                                                | SQLite's SQL dialect                                            |
| Transactions            | `BEGIN`, `COMMIT`, and savepoints                                                                                                | Only through `batch()`, since `BEGIN` and `COMMIT` are rejected |
| Access control          | Postgres roles and row-level security                                                                                            | No users, roles, or row-level security                          |
| Extensions              | `pgvector`, PostGIS, `pg_cron`, and [more](/docs/extensions/pg-extensions)                                                       | FTS5 full-text search, JSON, and math functions                 |
| Where you query it from | Any Postgres driver, the serverless driver, Hyperdrive, or the [Data API](/docs/data-api/get-started) on Postgres 18 and earlier | A Workers binding, or the REST API                              |

With Neon, the same connection string works from a Worker with the serverless driver, a Vercel function, a Python script, or `psql`. On Postgres 18 and earlier, the PostgREST-compatible Data API also serves tables over HTTP with row-level security, so a browser or mobile app can query them directly. D1 covers the SQLite features most apps use, including FTS5 full-text search and JSON functions. A D1 table can have <a href="https://developers.cloudflare.com/d1/platform/limits/" target="_blank" rel="nofollow noopener noreferrer">up to 100 columns</a>, a row can be up to 2 MB, and a query can bind up to 100 parameters.

### 5. Branches

|                         | Neon Free                                                              | D1 on Workers Free                               |
| :---------------------- | :--------------------------------------------------------------------- | :----------------------------------------------- |
| Branches                | 10 per project                                                         | Not available                                    |
| What a branch includes  | Database, auth, Object Storage, Functions, and Realtime, copy-on-write | Not available                                    |
| Test a change on a copy | Create a branch, usually ready in under a second                       | Export the database and import it into a new one |

A Neon branch shares its parent's data through copy-on-write, so it's ready for a preview deployment, a test run, or an agent experiment right away, and you can set it to expire after a time you choose ([branch expiration](/docs/guides/branch-expiration)). On D1, a copy is a new database that counts toward the 10-database limit, and <a href="https://developers.cloudflare.com/d1/best-practices/import-export-data/" target="_blank" rel="nofollow noopener noreferrer">the export blocks other requests</a> to the database you copy from while it runs.

### 6. History retention

|                    | Neon Free                                                                                                    | D1 on Workers Free                                             |
| :----------------- | :----------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------- |
| Restore window     | Any point in the last 6 hours (up to 1 GB of change history)                                                 | Any minute in the last 7 days                                  |
| During a restore   | Takes a few seconds, and saves the previous state to a backup branch                                         | Overwrites the database in place and cancels in-flight queries |
| Undo a restore     | Restore from the backup branch                                                                               | Restore to the bookmark the restore returns                    |
| Query a past state | Yes, without changing the database ([time travel queries](/docs/postgres/backup-restore/time-travel-assist)) | No, only a full restore                                        |
| Snapshots          | 1 manual snapshot                                                                                            | Not available                                                  |

D1 on Workers Free <a href="https://developers.cloudflare.com/d1/reference/time-travel/" target="_blank" rel="nofollow noopener noreferrer">keeps more history</a>, so you can go back up to a week. Neon Free keeps 6 hours, but a restore saves the state it replaced, and you can query any point in the window without restoring. For example, you can find the rows a bad `DELETE` removed and copy them back while your app keeps running on the current data.

### 7. Auth, file storage, functions, and realtime

|                            | Neon Free                                                                                                       | Cloudflare                         |
| :------------------------- | :-------------------------------------------------------------------------------------------------------------- | :--------------------------------- |
| Managed authentication     | [Managed Better Auth](/docs/auth/overview), 60K MAU per project                                                 | Not part of D1                     |
| File storage               | 5 GB of [Object Storage](/docs/storage/overview) per project, files up to 5 GiB                                 | Separate product (R2)              |
| Functions                  | 1M invocations per project, 15 minutes to the first byte, 2,048 MiB of memory                                   | Separate product (Workers)         |
| Realtime                   | [Realtime](/docs/realtime/overview) subscriptions that push query results to clients as the data changes (beta) | Separate product (Durable Objects) |
| Branches with the database | Yes, all four                                                                                                   | D1 has no branches                 |

On Neon, these services are part of the same project as the database, so a preview branch gets its own auth users and files along with its rows. Neon Functions can take up to 15 minutes to send the first byte, which leaves room for AI agents that chain several model calls ([runtime limits](/docs/compute/functions/reference/runtime-limits)). On Cloudflare, Workers Free runs your code with <a href="https://developers.cloudflare.com/workers/platform/limits/" target="_blank" rel="nofollow noopener noreferrer">100K requests a day and 10 ms of CPU time per request</a>.

<Admonition type="note">
Neon Functions, Object Storage, and Realtime run in four AWS regions today: US East (Ohio), US East (N. Virginia), Europe (Frankfurt), and Asia Pacific (Singapore). Create your project in one of them to use all three. Realtime also needs Postgres 18 or later.
</Admonition>

### 8. Egress

Egress is the data your project sends out over the internet, like query results, file downloads, and function responses.

|                   | Neon Free                                                                                       | D1 on Workers Free |
| :---------------- | :---------------------------------------------------------------------------------------------- | :----------------- |
| Monthly allowance | 5 GB per project                                                                                | Not charged        |
| Shared by         | Postgres, Object Storage, and Functions in the project                                          | Not applicable     |
| At the limit      | The project's compute is suspended and HTTP requests return `402` until the next billing period | Not applicable     |

D1 <a href="https://developers.cloudflare.com/d1/platform/pricing/" target="_blank" rel="nofollow noopener noreferrer">doesn't charge for data sent out of the database</a>. On Neon, each project gets [its own 5 GB a month](/docs/introduction/plans#public-network-transfer), so a second or third app doesn't use up the first app's allowance.

## How good is each free plan, practically?

Here's what a few common use cases look like on each platform, and what you'd pay for them.

### A developer with 12 small apps

Take a developer who keeps 12 small apps online at the same time: a portfolio, a few hackathon projects, demos for clients, and a habit tracker with about 200 users:

| Platform      | Plan                                              | Monthly total |
| :------------ | :------------------------------------------------ | :------------ |
| Neon          | Free                                              | **$0**        |
| Cloudflare D1 | Not supported on Workers Free, needs Workers Paid | **$5**        |

<details>
<summary>Curious how each total is calculated?</summary>

- **Assumptions:** each app has its own database of under 200 MB. The busiest app, the habit tracker, keeps its compute at 0.25 CU for about 6 hours a day, and the others get a few visits a week.
- **Neon:** the Free plan includes 100 projects, so each app gets its own project with its own 100 CU-hours, 1 GB of storage, and 5 GB of egress. The habit tracker uses 0.25 CU × 6 hours × 30 days = 45 CU-hours, and the other apps scale to zero between visits, so all 12 cost $0.
- **Cloudflare D1:** not supported on Workers Free, which allows 10 databases. Workers Paid costs $5 a month and includes 100K databases, for $5.

</details>

### A price tracker that saves 5K prices an hour

Take a price-tracking site that checks 5K products every hour, keeps 30 days of price history, and shows a price chart for each product:

| Platform      | Plan                                              | Monthly total |
| :------------ | :------------------------------------------------ | :------------ |
| Neon          | Free                                              | **$0**        |
| Cloudflare D1 | Not supported on Workers Free, needs Workers Paid | **$5**        |

<details>
<summary>Curious how each total is calculated?</summary>

- **Assumptions:** each hourly check inserts its 5K prices in one batch, and a nightly job deletes prices older than 30 days, so the tracker inserts 120K rows and deletes 120K rows a day. The table has one index, on product and time, and 30 days of history (3.6M rows) takes about 250 MB. The compute runs at 0.25 CU for about 8 hours a day, across the hourly imports and visitors' chart views.
- **Neon:** 0.25 CU × 8 hours × 30 days = 60 CU-hours, inside the project's 100 CU-hours, and 250 MB fits inside the 1 GB of storage, so the tracker costs $0. Neon bills compute time rather than rows, and inserting a 5K-row batch takes the compute less than a second.
- **Cloudflare D1:** <a href="https://developers.cloudflare.com/d1/platform/pricing/" target="_blank" rel="nofollow noopener noreferrer">inserts and deletes both count as rows written</a>, so the tracker writes 240K rows a day before index writes, more than twice the Free plan's daily 100K. On Workers Free, its queries would fail for part of every day. Workers Paid includes 50M rows written a month, and the tracker's 7.2M, plus index writes, fit inside it, for $5.

</details>

### A store with sales reports for its staff

Take a small online store with 200K orders from the past two years, whose staff opens the sales reports about 30 times a day:

| Platform      | Plan                                              | Monthly total |
| :------------ | :------------------------------------------------ | :------------ |
| Neon          | Free                                              | **$0**        |
| Cloudflare D1 | Not supported on Workers Free, needs Workers Paid | **$5**        |

<details>
<summary>Curious how each total is calculated?</summary>

- **Assumptions:** the orders take about 400 MB with indexes. Each report load runs 4 queries (revenue by month, top products, refunds, and orders by channel) over the last 12 months, about 100K orders, so each load reads about 400K rows. The storefront and the reports keep the compute at 0.25 CU for about 10 hours a day.
- **Neon:** 0.25 CU × 10 hours × 30 days = 75 CU-hours, inside the project's 100 CU-hours, and 400 MB fits inside the 1 GB of storage, so the store costs $0.
- **Cloudflare D1:** <a href="https://developers.cloudflare.com/d1/platform/pricing/" target="_blank" rel="nofollow noopener noreferrer">D1 counts every row a query scans</a>, even when an index on the order date narrows the scan to the last 12 months. 30 loads × 400K rows = 12M rows read a day, more than twice the Free plan's 5M, before any storefront queries. Workers Paid includes 25B rows read a month, and the store's 360M fit inside it, for $5.

</details>

On D1, you could keep the reports within the free limits by caching them or by maintaining a daily summary table, though that means more code to write and keep correct. On Neon, the same reports cost only the compute time they use.

## When to choose Neon Free vs D1 on Workers Free

Choose **Neon Free** if:

- You build more than 10 prototypes or side projects, or one of them could grow past 500 MB.
- Your app runs reports, scans tables, or writes in bulk, which would pass D1's daily row limits.
- You want Postgres, with your ORM, extensions like `pgvector`, and row-level security.
- You use an AI coding agent, and want a branch of the whole backend for each experiment, with a restore you can undo.
- You want auth, file storage, and functions in the same free project as the database.
- You query the database from outside Workers: Vercel, a Python script, a mobile backend, or your laptop.

Choose **D1 on Workers Free** if:

- Your whole app runs on Workers, and you want the database in the same account, CLI, and dashboard.
- Your queries read a few rows each through indexes, and your app writes fewer than 100K rows a day.
- You want restore points from the last 7 days on a free plan.
- Your app sends a lot of data out of the database, since D1 doesn't charge for egress.
- Your app queries the database around the clock at low volume, since D1 doesn't meter compute time, and Neon Free's 100 CU-hours cover about 13 hours a day at 0.25 CU.

### Recommendations by use case

- **For photo, document, and file-sharing apps:** Neon, since each project includes 5 GB of Object Storage that branches with the database.
- **For bots and webhook handlers on Workers:** D1, since each event reads or updates a few rows, the binding needs no connection setup, and the daily limits cover that traffic.
- **For multi-tenant SaaS prototypes and AI app builders:** Neon, since each tenant or generated app can get its own project with a database, auth, files, and functions, and Free includes 100 projects.
- **For hackathons and client demos:** Neon, since each demo gets its own project and stays online after the event without counting toward a 10-database limit.
- **For personal sites and small tools on Workers, like a guestbook or a link page:** D1, since the database is in the same account and dashboard as the Worker, and Wrangler runs a local copy of it on your laptop.
- **For AI search and RAG apps:** Neon, since `pgvector` stores embeddings in the same database as your app data.

## Frequently asked questions

<Faq>

<FaqItem question="What happens when I reach D1's free daily limits?">

Once your account reads 5M rows or writes 100K rows in a day, <a href="https://developers.cloudflare.com/d1/platform/pricing/" target="_blank" rel="nofollow noopener noreferrer">D1 queries fail until 00:00 UTC</a>, and your stored data isn't affected. On Neon Free, limits apply to each project: a project that uses its 100 CU-hours has its compute suspended until the next billing period, and your other projects keep running.

</FaqItem>

<FaqItem question="Does D1 count rows that a query doesn't return?">

Yes. D1 <a href="https://developers.cloudflare.com/d1/platform/pricing/" target="_blank" rel="nofollow noopener noreferrer">counts every row a query scans as a row read</a>, so a `SELECT` that scans 5K rows to return 10 counts as 5K rows read. Indexes reduce the rows scanned, but each index on a changed column adds a row written. On Neon, rows aren't counted at all, since you pay for the time the compute runs.

</FaqItem>

<FaqItem question="Which free plan keeps more history?">

D1. D1 on Workers Free can restore a database to <a href="https://developers.cloudflare.com/d1/reference/time-travel/" target="_blank" rel="nofollow noopener noreferrer">any minute in the last 7 days</a>, and Neon Free to any point in the last 6 hours. A D1 restore overwrites the database in place, while a Neon restore saves the previous state to a backup branch, and Neon also lets you query a past state without restoring.

</FaqItem>

<FaqItem question="Can I branch a database on a free plan?">

On Neon, yes. Neon Free includes 10 branches per project, and each branch includes the database, auth, Object Storage, Functions, and Realtime. D1 doesn't have branches on any plan, so you'd export a database and import it into a new one.

</FaqItem>

<FaqItem question="Can I use Neon from a Worker on the Workers Free plan?">

Yes. Connect through [Hyperdrive](/docs/guides/cloudflare-hyperdrive), which includes <a href="https://developers.cloudflare.com/hyperdrive/platform/pricing/" target="_blank" rel="nofollow noopener noreferrer">100K queries a day on Workers Free</a>, or through the [Neon serverless driver](/docs/serverless/serverless-driver) over HTTP or WebSockets. The rest of your app can stay on Workers ([Cloudflare Workers guide](/docs/guides/cloudflare-workers)).

</FaqItem>

<FaqItem question="Which free plan is better for AI agents?">

Neon. An agent can create a copy-on-write branch of the whole backend for each experiment, spread its work across up to 100 projects, and restore production to any point in the last 6 hours with a backup branch to undo it. D1 has no branches, and an agent that runs a bulk import or a table scan can use up the account's daily row limits.

</FaqItem>

</Faq>

## Continue the comparison

<DetailIconCards>
<a href="/guides/neon-vs-cloudflare-d1" title="Full comparison" description="Compare Neon and D1 on architecture, limits, branching, and cost" icon="database">Neon vs Cloudflare D1 overview</a>
<a href="/guides/neon-launch-plan-vs-cloudflare-d1-workers-paid" title="Paid plans" description="Compare Neon Launch and D1 on Workers Paid for an app in production" icon="wallet">Neon Launch vs D1 on Workers Paid</a>
<a href="/faqs/cloudflare-d1-alternative-postgres" title="Postgres for Workers" description="Use Postgres on Neon from a Cloudflare Workers app instead of D1" icon="postgres">D1 alternative for Postgres apps</a>
<a href="/faqs/migrate-cloudflare-d1-to-postgres" title="Migration" description="Move a D1 database to Postgres on Neon, step by step" icon="import">Migrate from D1 to Postgres</a>
</DetailIconCards>

<NeedHelp/>
