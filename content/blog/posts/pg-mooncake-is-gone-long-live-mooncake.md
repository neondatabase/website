---
title: 'pg_mooncake is gone, long live mooncake'
description: 'And the case for the LTAP dream'
excerpt: >-
  We started pg_mooncake on a bet: analytics on Postgres data matters, and
  Postgres plus the lakehouse would be the data stack for the next generation
  of apps...
date: '2026-11-29T09:00:00'
category: product
categories:
  - product
authors:
  - zhou-sun
  - pranav-aurora
  - cheng-chen
cover:
  image: https://cdn.neonapi.io/public/images/pages/blog/pg-mooncake-is-gone-long-live-mooncake/cover.jpg
  alt: pg_mooncake is gone, long live mooncake
isFeatured: false
seo:
  title: 'pg_mooncake is gone, long live mooncake - Neon'
  description: 'And the case for the LTAP dream'
  keywords: []
  noindex: false
  ogTitle: 'pg_mooncake is gone, long live mooncake - Neon'
  ogDescription: 'And the case for the LTAP dream'
  image: https://cdn.neonapi.io/public/images/pages/blog/pg-mooncake-is-gone-long-live-mooncake/social.png
---

First, the news: we are deprecating [pg_mooncake](https://neon.com/docs/extensions/pg_mooncake) and [pg_duckdb](https://github.com/duckdb/pg_duckdb) on Neon. The extensions can't be installed on new projects, and existing projects that use them won't be affected.

pg_mooncake itself is not going away. [pg_mooncake v0.3](https://github.com/Mooncake-Labs/pg_mooncake), powered by [Moonlink](https://github.com/Mooncake-Labs/moonlink), is live, and it will be community driven from here. Give it a try. It's a great way to get started with analytics on Postgres: pick a Postgres table, query its [Iceberg](https://iceberg.apache.org/) mirror, and see changes in under a second.

Now the longer story. Mooncake was the right direction: Postgres plus the [lakehouse](https://www.databricks.com/glossary/data-lakehouse) is the data stack for the next generation of apps and agents. But we learned the hard way that [CDC](https://www.databricks.com/glossary/change-data-capture) replication between the two isn't the right approach. It [builds a second database](https://www.databricks.com/blog/dispelling-ltap-myths), with a pipeline that always has to keep up.

Below is what building Mooncake, and a decade of trying to connect OLTP and OLAP, taught us. It led us to [LTAP](https://www.databricks.com/blog/lakebase-ltap-rethinking-database-storage) (Lake Transactional/Analytical Processing): a single table that serves both transactional and analytical workloads without compromise. LTAP is live in [Lakebase](https://neon.com/lakebase) on Databricks and is coming soon to Neon.

## The mooncake story

In 2024, we looked at Iceberg for the first time and immediately realized that any system that wants to own its storage is doomed.

The "operational" layer had to be rebuilt on the lake.

We called [Nikita](https://www.linkedin.com/in/nikitashamgunov/). One week later, we were on a Zoom with [Khosla Ventures](https://www.khoslaventures.com/) investors. After the meeting, we got a message: "It's a 5/10 pitch, but here's some money."

At Mooncake, we bet that Postgres and the lakehouse would be the data stack for the next generation of apps and companies.

We were so damn right. But we were struggling anyway.

We were a connector between Postgres and the lakehouse, and a connector doesn't own either side. The only way to survive was to become a CDC tool.

Then one Sunday, Nikita called again. [Neon had just joined Databricks](https://neon.com/blog/neon-and-databricks), and his pitch was one question: "Do you want to be a CDC tool, or do you want to solve the data problem?"

The journey since has been more exciting than we imagined. It's rare luck to work on something meaningful ([Lakebase](https://neon.com/lakebase)), something we're good at (TP + AP), and something we're genuinely interested in (Data + AI), all at once.

<Admonition type="note" title="Context">
Neon joined Databricks in May 2025 ([announcement](https://neon.com/blog/neon-and-databricks)), and [Mooncake Labs followed in October 2025](https://www.databricks.com/blog/mooncake-labs-joins-databricks-accelerate-vision-lakebase). Neon's storage architecture is the foundation of Lakebase, and the database you run on Neon today is [Lakebase Postgres](https://neon.com/lakebase).
</Admonition>

## HTAP is really, really dead

Last year we wrote a post saying [HTAP is dead](https://neon.com/blog/htap-is-dead). If you ask Google "is HTAP dead," it says yes, based on that post :)

That post ended with a question: how do we CDC from our [OLTP](https://www.databricks.com/glossary/oltp) system to the [data lake](https://www.databricks.com/glossary/data-lake) efficiently?

Mooncake was our attempt to answer it.

[pg_mooncake v1](https://github.com/Mooncake-Labs/pg_mooncake) was a columnstore table in Postgres, arguably the first system to put metadata in a database and data in [Parquet](https://parquet.apache.org/). We're glad to see [DuckLake](https://ducklake.select/) take that design to another level.

v1 taught us two hard lessons:

- Cloud giants never allow your Postgres extension.
- For OLTP, customers want Postgres semantics. 100% of them.

So we started pg_mooncake v2 and [Moonlink](https://github.com/Mooncake-Labs/moonlink), the best (maybe the only) OSS zero-ETL solution between Postgres and Iceberg.

Then we stopped. Here is why: Exactly one year ago, we were preparing a [CH-benCHmark](https://db.in.tum.de/research/projects/CHbenCHmark/) run for a Postgres conference talk. We ran [TPC-C](https://www.tpc.org/tpcc/) and started watching our Iceberg table.

It blew up on a tiny table: 10 rows, overwritten again and again.

Rapidly rewriting a small table, or a small part of a big one, is a common OLTP pattern. On the lake side it means 100x amplification across ingest, index lookups, and compaction.

"Damn, we are building a niche system again."

A system for the 0.1% who know they need a fast dashboard on their freshest data, and are willing to set up a whole system around it.

That's the curse of HTAP. It turns out the curse follows you into CDC.

## LTAP: columnstore is a storage optimization

At Databricks, we got another chance to look at the OLTP/OLAP divide from first principles, with the best possible team.

In classic Postgres, your data lives in files on one machine, and the only way out is through the database: a query, or [the replication stream](https://www.postgresql.org/docs/current/logical-replication.html). That's why every analytics-on-Postgres product is really an extraction tool. pg_mooncake v1 extracted from the inside, as an extension. Moonlink extracted from the outside, as CDC.

Lakebase changes the premise. [The WAL](https://www.postgresql.org/docs/current/wal-intro.html) and data files are no longer on a single machine; they live in [separate, scalable storage](https://neon.com/docs/introduction/architecture-overview). Your data is already out, all of it, for every table. There is nothing to extract.

Once that's true, a columnstore stops being a product and becomes an optimization. The storage layer was already compacting pages in the background. Now it writes them in a columnar format too. Nothing is lost in the translation, so the original pages can be rebuilt from it. Postgres keeps reading pages, and analytical engines read columns.

You don't set it up, the same way you don't set up a [checkpoint](https://www.postgresql.org/docs/current/wal-configuration.html). There is no list of tables to opt into. A query sees everything committed before it started. And our 10-row table? Tiny hot tables just stay in the page cache. The storage layer decides what's worth columnarizing. The workload that broke our CDC approach becomes a non-event.

HTAP tried to build one engine that does everything. CDC built a second database. LTAP is neither. It's Postgres, with smarter storage.

<Admonition type="note" title="Go deeper">
Reynold Xin's [From monolith to Lakebase to LTAP](https://www.databricks.com/blog/lakebase-ltap-rethinking-database-storage) walks through the architecture from the storage layer up. [Dispelling LTAP myths](https://www.databricks.com/blog/dispelling-ltap-myths) covers the common objections: whether one copy of the data means slow lookups or slow scans, whether lake tables are always stale, and why logical replication is a different thing.
</Admonition>

## The future is agent native

Here is why this matters more now than it did a year ago.

Every agent gets a database. Every session, every app an agent spins up, every [branch](https://neon.com/docs/introduction/branching) it creates. Agents create tables and workflows faster than any human can.

Now ask a simple question: what happened across all of those sessions?

You can never build a pipeline for that. Nobody is going to create [a publication and a slot](https://www.postgresql.org/docs/current/logical-replication.html) for a database that was born four seconds ago and may be gone in an hour. Either the data is in the lake the moment the table exists, or it's invisible.

And analytics is only one access path. Agents need search too, which used to mean a separate search engine and another pipeline. So we built it in: [Lakebase Search](https://neon.com/docs/ai/lakebase-search) gives you [vector](https://github.com/pgvector/pgvector) and [BM25](https://en.wikipedia.org/wiki/Okapi_BM25) search directly in Postgres. Multi-modal is next. One table, many ways to read it, nothing to sync.

That's the LTAP dream.

## What's next

Where each piece stands today:

- **pg_mooncake and pg_duckdb on Neon:** existing projects keep working as they do today. New projects can't install either extension.
- **The pg_mooncake code:** open source and community driven. pg_mooncake v0.3, powered by Moonlink, is in the [pg_mooncake repo](https://github.com/Mooncake-Labs/pg_mooncake), and [Moonlink](https://github.com/Mooncake-Labs/moonlink) has its own repo.
- **Lakebase Search:** available on Neon now. The [get started guide](https://neon.com/docs/ai/lakebase-search-get-started) covers vector, keyword, and hybrid search in Lakebase Postgres.
- **LTAP:** live in Lakebase on Databricks today, and coming to Neon next. We'll announce it in the [Neon changelog](https://neon.com/docs/changelog) when it's available.
- **Questions:** ask us in the [Neon Discord](https://neon.com/discord).

pg_mooncake is gone. Long live mooncake. 🥮
