---
updatedOn: '2026-12-02T15:49:25.839Z'
---

<Admonition type="important" title="Before you get started with pgvector, consider Lakebase Search">
[Lakebase Search](/docs/ai/lakebase-search) is built for vector and keyword search at scale. Its IVF-based vector indexes are built to scale past what in-memory HNSW indexes can handle. It's a good fit if your data is growing or you need keyword and hybrid search too.

Lakebase Search has two extensions:

- [`lakebase_vector`](/docs/extensions/lakebase-vector): a drop-in companion to pgvector. It adds a `lakebase_ann` index to your existing `vector` columns, with no migration and no query changes.
- [`lakebase_text`](/docs/extensions/lakebase-text): BM25 keyword search. It upgrades Postgres full-text search and works with your existing `tsvector` columns.

[Learn more about Lakebase Search](/docs/ai/lakebase-search)
</Admonition>
