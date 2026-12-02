---
title: The lakebase_text extension
subtitle: BM25 full-text search for Lakebase Postgres
summary: >-
  The lakebase_text extension adds the lakebase_bm25 index type to Lakebase Postgres
  for BM25 full-text search. It requires no migration from Postgres's built-in
  full-text search. Standard tsvector types and tsquery operators work unchanged.
  Use this page to enable the extension, create a lakebase_bm25 index, query
  with the <@> operator and to_bm25query function, configure the default_limit
  and prefilter GUCs, set fallback parameters at the index level, and reference
  all types, operators, functions, and index parameters.
enableTableOfContents: true
redirectFrom:
  - /docs/extensions/lakebase_text
updatedOn: '2026-12-01T18:41:20.690Z'
---

The `lakebase_text` extension adds a `lakebase_bm25` index type to Postgres for [BM25](https://en.wikipedia.org/wiki/Okapi_BM25) full-text search. It is a native upgrade to Postgres's built-in full-text search: standard `tsvector` type and query operators work unchanged; only the index type changes.

See [Lakebase Search](/docs/ai/lakebase-search) for the architecture and the companion `lakebase_vector` extension.

## Why lakebase_text?

Postgres's built-in full-text search uses GIN indexes with `tsvector`. GIN works well for boolean filtering, but it has two limitations for search relevance:

- **No BM25 ranking.** GIN uses `ts_rank`, which does not use global corpus statistics, so scores degrade as data grows. BM25 is more accurate, accounting for term frequency, document length, and corpus-wide statistics together.
- **No top-K pushdown.** GIN must score all matching documents even when you only need the top 10. For large tables, this means significant unnecessary work on every query.

`lakebase_bm25` adds a first-class BM25 index with Block-Max WAND top-K pushdown: the index returns only the K most relevant results directly, without scoring the entire match set. It fully preserves standard `tsvector` types and existing query operators. No application logic changes are required.

## Enable the lakebase_text extension

Install the extension in the [Neon SQL Editor](/docs/get-started/query-with-neon-sql-editor) or from a client such as [psql](/docs/connect/query-with-psql-editor):

```sql
CREATE EXTENSION IF NOT EXISTS lakebase_text;
```

`lakebase_text` requires Postgres 16 or later. It has no extension dependencies; unlike `lakebase_vector`, it does not require `pgvector`.

`lakebase_text` relies on a preloaded library that Neon enables by default. If you've customized your project's [preloaded libraries](/docs/extensions/pg-extensions#extensions-with-preloaded-libraries), make sure `lakebase_text` is in the list.

### Upgrade the extension and indexes

A new Lakebase Search release can add features, fixes, and performance improvements. Although Lakebase Search is released as part of Neon updates, it does not upgrade everything automatically. In `lakebase_text`, two things upgrade separately and carry version numbers that are unrelated to each other:

- **The extension version** is the version of the SQL objects that `CREATE EXTENSION lakebase_text` creates, including its data types, functions, operators, and the `lakebase_bm25` index access method. This version is reported by `SELECT installed_version FROM pg_available_extensions WHERE name = 'lakebase_text'`. `ALTER EXTENSION lakebase_text UPDATE` updates this version.
- **The index storage format** is the on-disk layout of a `lakebase_bm25` index. The extension may introduce updated index storage formats in an update, unlocking more features and delivering better performance. All newly created indexes automatically use the latest storage format, while existing indexes can be upgraded to the new format using `REINDEX INDEX CONCURRENTLY` after a newer storage format is available.

Upgrading is not urgent. The extension is compatible with SQL objects and index storage formats from older versions, but staying current keeps you on the supported, best-performing path and avoids a larger migration later, so upgrade when convenient rather than deferring indefinitely.

<Admonition type="note">
The latest available extension version is reported by `SELECT default_version FROM pg_available_extensions WHERE name = 'lakebase_text'`.
</Admonition>

## Quick start

Create a table with a `tsvector` column and insert data:

```sql
CREATE TABLE documents (
    id serial PRIMARY KEY,
    passage text,
    vector tsvector
);

INSERT INTO documents (passage, vector) VALUES
('PostgreSQL is a powerful, open-source object-relational database system.', to_tsvector('english', 'PostgreSQL is a powerful, open-source object-relational database system.')),
('Full-text search is a technique for searching in plain-text documents.', to_tsvector('english', 'Full-text search is a technique for searching in plain-text documents.')),
('BM25 is a ranking function used by search engines to estimate document relevance.', to_tsvector('english', 'BM25 is a ranking function used by search engines to estimate document relevance.')),
('PostgreSQL provides advanced features like full-text search and window functions.', to_tsvector('english', 'PostgreSQL provides advanced features like full-text search and window functions.')),
('Effective ranking algorithms like BM25 improve information retrieval results.', to_tsvector('english', 'Effective ranking algorithms like BM25 improve information retrieval results.'));
```

Create a `lakebase_bm25` index on the `tsvector` column:

```sql
CREATE INDEX documents_passage_bm25 ON documents USING lakebase_bm25 (vector);
```

<Admonition type="important" title="Create the index after inserting data">
`lakebase_bm25` computes corpus-wide statistics (document count, term frequencies) at index build time and updates them at VACUUM time. Create the index after your initial data load. After bulk-loading a large amount of new data, run `VACUUM` manually to keep BM25 scores accurate.
</Admonition>

Set how many results the index returns and run a BM25 search:

```sql
SET lakebase_bm25.default_limit TO 5;

SELECT
  id,
  vector <@> to_bm25query(to_tsvector('english', 'PostgreSQL'), 'documents_passage_bm25') AS score
FROM documents
ORDER BY score
LIMIT 5;
```

The `<@>` operator calculates the negative BM25 score of a document against a query. Ordering by score ascending returns the most relevant documents first (lower negative score = higher relevance).

`to_bm25query` constructs a `bm25query_tsvector` value by combining the query `tsvector` with the object identifier of the BM25 index. The index identifier is required because BM25 scoring depends on corpus-wide statistics stored in the index.

<Admonition type="note">
A `lakebase_bm25` index scan can omit any number of rows whose `<@>` value is exactly `0.0`. Do not rely on zero-distance rows being returned or on their order. To evaluate every row, set `lakebase_bm25.enable_scan` to `off` to use a sequential scan instead.
</Admonition>

## Keep the index accurate

BM25 statistics are computed at index build time. Run `VACUUM` after a bulk load to give the index a chance to incorporate buffered rows into its scoring statistics:

```sql filename="PostgreSQL"
VACUUM documents;
```

Small batches can remain buffered until they reach the index's merge threshold. If you need the statistics to reflect those writes immediately, rebuild the index with `REINDEX`.

To maintain query and update performance, `VACUUM` must clean the index promptly. For a table dedicated to text search, Neon recommends setting `autovacuum_vacuum_insert_scale_factor` to `0` so the insert-triggered autovacuum threshold does not grow with the table:

```sql filename="PostgreSQL"
ALTER TABLE documents SET (
  autovacuum_vacuum_insert_scale_factor = 0
);
```

With the scale factor set to `0`, `autovacuum_vacuum_insert_threshold` determines the fixed number of inserted tuples that triggers autovacuum. Tune that threshold based on your workload.

<Admonition type="warning">
BM25 global statistics are not MVCC-versioned. If `VACUUM` updates the statistics while a transaction is using an older MVCC snapshot, the transaction can calculate scores using statistics newer than its row snapshot. Row visibility remains MVCC-compliant, but scores, rankings, and top-K results can change within a `REPEATABLE READ` transaction. Do not rely on snapshot-stable BM25 rankings across a concurrent `VACUUM`, including autovacuum.
</Admonition>

## Configure default_limit

The `lakebase_bm25.default_limit` GUC controls how many results the index returns before Postgres applies any `LIMIT` clause from your query. The default is `1000`.

```sql
-- Return at most 10 results from the index
SET lakebase_bm25.default_limit TO 10;
```

Setting this value to match your query's `LIMIT` avoids unnecessary work when you only need a small top-K result set.

## Fallback parameters

You can store search parameters directly in an index as storage parameters, rather than setting them per session or transaction with GUCs. This is useful when you have multiple indexes, prefer not to set GUCs, or want to configure search behavior offline.

Set `default_limit` at index creation:

```sql
CREATE INDEX documents_passage_bm25 ON documents USING lakebase_bm25 (vector)
WITH (default_limit = 5);
```

Queries against this index use `default_limit = 5` without requiring a `SET` command:

```sql
SELECT
  id,
  vector <@> to_bm25query(to_tsvector('english', 'PostgreSQL'), 'documents_passage_bm25') AS score
FROM documents
ORDER BY score
LIMIT 5;
```

Update a storage parameter on an existing index:

```sql
ALTER INDEX documents_passage_bm25 SET (default_limit = 10);
```

GUCs take precedence over index storage parameters when both are set. To avoid hard-to-diagnose behavior, use only one method at a time.

## Prefilter

In a filtered query, Postgres applies `WHERE` conditions after the index scan returns results. If your filter eliminates many rows, the index may return far more results than your `LIMIT` requires.

The `lakebase_bm25.prefilter` GUC enables the index to evaluate filter conditions before computing BM25 scores, pruning the search space early:

```sql
SET lakebase_bm25.default_limit TO 5;
SET lakebase_bm25.prefilter = on;

SELECT
  id,
  vector <@> to_bm25query(to_tsvector('english', 'PostgreSQL'), 'documents_passage_bm25') AS score
FROM documents
WHERE id % 1000 = 0
ORDER BY score
LIMIT 5;
```

Prefilter is recommended when the filter is **strict** (eliminates many rows) or **unpredictable** (eliminates an unknown number of rows), and **cheap to evaluate** (much cheaper than computing BM25 scores). Enabling it for a loose or expensive filter may be slower than the default.

## Reference

### Types

| Type                 | Description                                                                                                   |
| :------------------- | :------------------------------------------------------------------------------------------------------------ |
| `bm25query_tsvector` | Combines a query `tsvector` with the object identifier of a BM25 index. Passed as the right operand to `<@>`. |

### Operators

| Operator | Arguments                        | Result   | Description                                                                                                                               |
| :------- | :------------------------------- | :------- | :---------------------------------------------------------------------------------------------------------------------------------------- |
| `<@>`    | `tsvector`, `bm25query_tsvector` | `double` | Returns the negative BM25 score of a document against a query, in the context of the BM25 index. Order ascending for most-relevant-first. |

### Operator classes

| Operator class      | Default | Operator                            |
| :------------------ | :------ | :---------------------------------- |
| `tsvector_bm25_ops` | Yes     | `<@>(tsvector, bm25query_tsvector)` |

### Functions

| Function                                       | Returns              | Description                                                                                          |
| :--------------------------------------------- | :------------------- | :--------------------------------------------------------------------------------------------------- |
| `to_bm25query(query tsvector, index regclass)` | `bm25query_tsvector` | Constructs a `bm25query_tsvector` from a query `tsvector` and the object identifier of a BM25 index. |

### Index storage parameters

| Parameter       | Type    | Default | Domain       | Description                                                                      |
| :-------------- | :------ | :------ | :----------- | :------------------------------------------------------------------------------- |
| `k1`            | real    | `1.2`   | `[1.2, 2.0]` | BM25 `k1` parameter. Controls term frequency saturation.                         |
| `b`             | real    | `0.75`  | `[0.0, 1.0]` | BM25 `b` parameter. Controls document length normalization.                      |
| `default_limit` | integer | `1000`  | `[1, 65535]` | Fallback value for `lakebase_bm25.default_limit`. GUCs take precedence when set. |
| `prefilter`     | boolean | `false` | —            | Fallback value for `lakebase_bm25.prefilter`. GUCs take precedence when set.     |

### Search parameters (GUCs)

| GUC                           | Type    | Default | Description                                                                                           |
| :---------------------------- | :------ | :------ | :---------------------------------------------------------------------------------------------------- |
| `lakebase_bm25.default_limit` | integer | `1000`  | Controls how many results the index returns. Set to match your query's `LIMIT` for best performance.  |
| `lakebase_bm25.prefilter`     | boolean | `false` | Enables filter evaluation before BM25 score computation. Recommended for strict, cheap filters.       |
| `lakebase_bm25.enable_scan`   | boolean | `on`    | Enables or disables `lakebase_bm25` index scans. Set to `off` for testing to force a sequential scan. |

<NeedHelp />
