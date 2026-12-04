---
title: Optimize Lakebase Search
subtitle: Tune search to hit your recall, latency, and cost targets
summary: >-
  A goal-oriented guide to tuning Lakebase Search on Neon. For each target, it
  names the setting that matters most and a concrete starting point: lakebase_ann.probes for
  recall, prefilter and fewer probes for latency, RaBitQ quantization for
  index size, lakebase_ann_prewarm for cold starts, and the lakebase_bm25
  parameters for full-text and hybrid search. Start with lakebase_ann_advise,
  then hand-tune only where you need to. For exact ranges and defaults, it
  links to the lakebase_vector and lakebase_text reference pages.
enableTableOfContents: true
updatedOn: '2026-12-04T13:59:48.004Z'
---

Lakebase Search performs well on its defaults, so you typically don't need to tune it. When tuning helps (for example, searches miss relevant results or run slower than you want), it trades off three things: recall (getting the right rows back), latency (how fast the query returns), and cost (how much compute you use).

This page covers the settings you can tune and the tradeoff each one makes. For exact ranges and defaults, it links to the [lakebase_vector](/docs/extensions/lakebase-vector) and [lakebase_text](/docs/extensions/lakebase-text) reference pages.

## At a glance

Each goal has one main setting. Changing it improves that goal at the expense of another.

| Goal                    | What to change                                           | The tradeoff                           |
| :---------------------- | :------------------------------------------------------- | :------------------------------------- |
| Higher recall           | More probes (`lakebase_ann.probes`)                      | Slower queries                         |
| Lower query latency     | Fewer probes (`lakebase_ann.probes`)                     | Lower recall                           |
| Faster filtered queries | `lakebase_ann.prefilter` on selective filters            | Overhead on loose or expensive filters |
| Lower cost              | A smaller index with RaBitQ types (`rabitq8`, `rabitq4`) | Some loss of precision                 |
| Faster cold starts      | `lakebase_ann_prewarm` before traffic arrives            | Warming work up front                  |
| Accurate BM25 ranking   | `VACUUM` after bulk loads                                | Maintenance work on the table          |

## Start with the advisor

Before you hand-tune anything, run `lakebase_ann_advise`. It runs sample queries against your index and returns candidate `probes` values across a range of recall, each with its measured latency. Pick the fastest row that meets your recall target.

Pass real query vectors if you have them, or sample from the indexed table with `lakebase_ann_sample`:

```sql
SELECT probes, recall, avg_ms, p50_ms, p95_ms
FROM lakebase_ann_advise(
  'items_embedding_idx'::regclass,
  ARRAY(
    SELECT embedding FROM lakebase_ann_sample(NULL::items, 512)
    WHERE embedding IS NOT NULL
  )
);
```

Then set the `probes` value from the row you chose:

```sql
SET lakebase_ann.probes TO '10';
```

The advisor recommends and measures; it doesn't change your index. The call can take a while on a large index, and its recall and latency are estimates, so verify a value on your workload before relying on it. Run it when the database isn't under heavy load, since it runs real queries on your compute and load can skew the latency numbers. It's built on `lakebase_ann_tune` and `lakebase_ann_latency`, which you can also run on their own. For the full inputs, column meanings, and version requirements, see [Get recommended probes values](/docs/extensions/lakebase-vector#get-recommended-probes-values).

## Improve recall

The main setting for recall is **`lakebase_ann.probes`**, the number of IVF partitions the query scans. Raising it searches more of the index, so you get more of the true nearest neighbors back, at the cost of latency. Check your index's partition layout with `lakebase_ann_index_info` first, because the shape of `probes` has to match the `lists` array it reports (one value for a one-level index, two for a two-level one).

```sql
-- Find your lists array, then set probes to match its shape.
SELECT lakebase_ann_index_info('items_embedding_idx');

SET lakebase_ann.probes TO '20';
```

Three secondary settings help once probes alone stop improving recall. `lakebase_ann.epsilon` controls how many candidates get reranked, so a higher value reranks more of them for better ranking accuracy, and it takes longer. It applies to the rerank step for every vector data type (`vector`, `halfvec`, `rabitq4`, and `rabitq8`), not just quantized ones. At index build time, `build_mode = 'quality'` improves recall in exchange for a much longer build (use it only for tables up to 50 million vectors), and setting `lists` explicitly lets you override the automatic partition layout. The reference covers the ranges and defaults for all three: see [Index tuning](/docs/extensions/lakebase-vector#index-tuning).

## Lower query latency

The fastest way to cut latency is to **scan less of the index**: lower `lakebase_ann.probes`. That's the direct inverse of raising it for recall, so move it in small steps and watch recall as you go. The advisor's latency columns show you the cost of each value before you commit to one.

For a filtered query, `lakebase_ann.prefilter` evaluates your `WHERE` conditions before full-precision reranking instead of after, which avoids reranking rows the filter would remove. It helps when the filter is cheap and removes most rows, and it can add overhead when the filter matches many rows or is expensive, so measure it on your own query. See [Prefilter](/docs/extensions/lakebase-vector#prefilter).

One thing to get right from application code: these settings are session GUCs, so the `SET` and the query have to run on the same connection. With a connection pool or the [Neon serverless driver](/docs/serverless/serverless-driver), where each statement can land on a different connection, use `SET LOCAL` in a transaction with the query. Neon's pooler is PgBouncer, so `SET LOCAL` scopes the setting to that transaction, and Postgres resets it automatically on commit or rollback.

## Lower cost and speed up cold starts

Cost tracks index size and how much compute you run, and the biggest factor in index size is **RaBitQ quantization**. The `rabitq8` and `rabitq4` types store vectors in a smaller, quantized form, which shrinks the index in exchange for some loss of precision. See the [operator classes](/docs/extensions/lakebase-vector#operator-classes) table for the full set and the metric each one supports.

Compute scales to zero when the database is idle, so an idle search database stops paying for compute, though storage still bills (see [how Lakebase Search works](/docs/ai/lakebase-search#how-lakebase-search-works)). The tradeoff is the first query after a wake, which is slower while the index loads into memory. Run `lakebase_ann_prewarm` after the compute starts and before traffic arrives:

```sql
-- Full search scope: prewarm everything the search path reads.
SELECT lakebase_ann_prewarm('items_embedding_idx');

-- Routing scope: faster, and a better cost-performance tradeoff on large indexes.
SELECT lakebase_ann_prewarm('items_embedding_idx', scope => 'routing');
```

Use `routing` scope for a large index when you want most of the cold-start benefit for less warming work, and `search` scope to warm the full hot portion. See [Prewarm an index](/docs/extensions/lakebase-vector#prewarm-an-index).

## Tune full-text (BM25)

For BM25-ranked full-text search, the first setting is **`lakebase_bm25.default_limit`**, the number of results the index returns before your query's `LIMIT` applies. When your query has no filter, start by setting it to match your `LIMIT`, which stops the index from doing top-K work you discard:

```sql
SET lakebase_bm25.default_limit TO 10;
```

When your query does filter, some returned rows get removed by the filter, so matching `LIMIT` can leave you short. Either raise `default_limit` so enough rows survive the filter, or, for a filter predicate the index scan evaluates, enable `lakebase_bm25.prefilter` so rejected rows don't take up slots (joins and later plan filters run after the scan, so they aren't affected).

Relevance itself is tuned at the index with two storage parameters: `k1` controls term-frequency saturation and `b` controls document-length normalization. Run `VACUUM` after a bulk load to give the index a chance to incorporate buffered rows into its scoring statistics. Small batches can remain buffered until they reach the index's merge threshold; if you need the statistics to reflect those writes immediately, rebuild the index with `REINDEX`. For a table dedicated to search, setting `autovacuum_vacuum_insert_scale_factor` to `0` keeps the insert-triggered threshold from drifting as the table grows. As with vector search, `lakebase_bm25.prefilter` helps a strict, cheap filter and can hurt a loose or expensive one. See [Configure default_limit](/docs/extensions/lakebase-text#configure-default_limit), [Keep the index accurate](/docs/extensions/lakebase-text#keep-the-index-accurate), and [Prefilter](/docs/extensions/lakebase-text#prefilter).

If you change tokenization (stop words, synonyms, or the language analyzer), follow the full procedure in [lakebase_tokenizer](/docs/extensions/lakebase-tokenizer): reload the dictionary, then regenerate the stored `tsvector` values so old and new rows tokenize the same way. Otherwise your scores mix two tokenizations.

## Tune hybrid search

Hybrid search has no single index setting; you tune it in the query that fuses the two result lists. The two things you tune are the **candidate count** each search contributes and the **RRF constant** that weights rank positions. Fewer candidates run faster and can drop borderline matches; the RRF constant shifts how much a high rank in one list counts. The [hybrid search example](/docs/ai/lakebase-search-get-started#fuse-ranks-with-rrf) is the place to adjust both, since it owns the full query.

Reranking with Jev is an optional step: it reads each candidate alongside the query and reorders by relevance, which can improve quality but adds one AI Gateway call per query. Weigh that call against your latency and cost budget, and keep the plain [RRF path](/docs/ai/lakebase-search-get-started#fuse-ranks-with-rrf) as a fallback. See [Combine results with hybrid search](/docs/ai/lakebase-search-get-started#combine-results-with-hybrid-search).

## Advanced: force a plan for a slow filtered query

<Admonition type="warning" title="Situational, and workload-specific">
The techniques below are standard Postgres, not Lakebase Search settings, and they help only in specific situations. They can make the common case slower. Treat them as last resorts, test them against your own queries, and keep them only if you measure a clear win.
</Admonition>

Sometimes a filtered query picks a plan that ignores the ANN index or scans more than it needs, and no amount of index tuning fixes the plan choice itself. Two Postgres-level techniques for that case:

- **Override the planner.** Turning off a scan type the planner keeps choosing, with `SET enable_bitmapscan = off`, or forcing a custom plan for a parameterized query, with `SET plan_cache_mode = force_custom_plan`, can push it toward the index scan you want. These are broad, so scope them as tightly as you can.
- **One vector index per tenant.** For a multi-tenant table where every query filters to one tenant, a separate index per tenant can beat a single shared index with a tenant filter, at the cost of more indexes to build and maintain.

Both depend entirely on your data and query shapes. Measure the plan before and after on your own queries before you adopt either one.

<NeedHelp />
