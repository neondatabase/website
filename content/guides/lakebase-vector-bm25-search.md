---
title: 'Build a knowledge base with vector and BM25 search using the Lakebase Search extensions'
subtitle: 'Learn how to build a semantic and full-text search application with Next.js and the lakebase_vector and lakebase_text extensions.'
author: dhanush-reddy
enableTableOfContents: true
createdAt: '2026-06-15T00:00:00.000Z'
updatedOn: '2026-12-29T11:26:29.276Z'
---

When building an AI application, like a knowledge base, a support agent, or a retrieval-augmented generation (RAG) pipeline, you typically need two types of search:

1. **Semantic (vector) search:** To find documents based on meaning and context using AI embeddings.
2. **Keyword (full-text) search:** To find documents based on exact keyword matches.

Historically, doing this in Postgres meant using `pgvector` with an HNSW index for vectors, and built-in full-text search with a GIN index for keywords. This works, but it hits scaling limits. HNSW indexes must fit in memory and build slowly. GIN indexes lack native BM25 relevance scoring and must scan every match before applying a `LIMIT` (no top-K pushdown), so keyword search slows down on large tables.

The Lakebase Search extensions, `lakebase_vector` and `lakebase_text`, address these problems with two new index types:

- **`lakebase_vector`**: A drop-in upgrade for `pgvector` that uses IVF (Inverted File) partitioning and [RaBitQ quantization](https://www.elastic.co/search-labs/blog/rabitq-explainer-101) to scale to over 1 billion vectors on a single index, with 50-100x faster index builds.
- **`lakebase_text`**: A BM25 full-text search index that integrates with native Postgres `tsvector` types, with true BM25 relevance scoring and top-K pushdown.

Because these indexes live in storage rather than being bound to compute memory, they work with Neon's [scale-to-zero](/docs/introduction/scale-to-zero) compute and carry over when you [branch your database](/docs/introduction/branching).

In this guide, you’ll build a small knowledge base application with Next.js that uses the `lakebase_vector` and `lakebase_text` extensions for semantic and keyword search. The search runs entirely in Lakebase Postgres, with no external search service or vector database.

## Prerequisites

Before you begin, make sure you have the following:

1. **Node.js:** Version `22` or later installed on your machine. You can download it from [nodejs.org](https://nodejs.org/).
2. **A Neon account with AI Gateway credits:** This guide uses the [Neon AI Gateway](/docs/ai-gateway/overview) to generate vector embeddings. The AI Gateway needs [prepaid credits](/docs/ai-gateway/prepaid-credits), which you can buy on any plan, including the Free plan. Sign up at [console.neon.tech](https://console.neon.tech/signup).
3. **The Neon CLI**, installed and authenticated:

   ```bash filename="Terminal"
   npm i -g neon@latest
   neon login
   ```

   See the [Neon CLI quickstart](/docs/cli/quickstart) for more details.

## Core concepts

You'll work with two Lakebase Search extensions. Each adds index types and operators to Postgres:

### Index types

- **`lakebase_ann`**: Approximate nearest neighbor search for vectors. Like a semantic search engine that finds documents based on meaning, even if they don't share exact keywords.
- **`lakebase_bm25`**: Full-text search with BM25 relevance scoring. Like a search engine that ranks results by how relevant they are to your query.

### Operators

- **`<=>`**: Cosine distance between two vectors (from `pgvector`). Returns a value between `0` (identical) and `2` (opposite).
- **`<@>`**: BM25 relevance score (from `lakebase_text`). Returns a negative score where lower values mean higher relevance.

### Functions and types

- **`tsvector`**: A Postgres type that stores preprocessed text for search. Example: `'hello':1 'world':2`
- **`to_tsvector()`**: Converts raw text into a `tsvector`. Example: `to_tsvector('english', 'hello world')`
- **`to_bm25query()`**: Converts a `tsvector` into a BM25-optimized query for the `<@>` operator. Example: `to_bm25query(to_tsvector('english', 'search term'), 'index_name')`

### Operator classes

- **`vector_cosine_ops`**: Used with `lakebase_ann`. Indexes vectors for cosine similarity search.
- **`tsvector_bm25_ops`**: Used with `lakebase_bm25`. Enables BM25 relevance scoring on `tsvector` columns.

### Examples

**Cosine distance (`<=>`)**

Imagine two arrows pointing in different directions. The cosine distance measures the angle between them. Same direction (0 degrees) means distance is `0` (most similar). Opposite directions (180 degrees) means distance is `2` (least similar).

```sql
-- Similar vectors: small distance
SELECT '[1,0,0]'::vector <=> '[0.9,0.1,0]'::vector;
-- Result: ~0.006

-- Different vectors: large distance
SELECT '[1,0,0]'::vector <=> '[0,0,1]'::vector;
-- Result: 1
```

**BM25 scoring (`<@>`)**

BM25 is the algorithm behind search engines like Elasticsearch. It ranks documents based on how often a term appears in a document, how rare the term is across all documents, and document length. The `<@>` operator returns a negative score because it uses log-odds math where lower (more negative) values mean higher relevance.

```sql
-- "password reset" matches the password article strongly
SELECT content_tsv <@> to_bm25query(
  to_tsvector('english', 'password reset'),
  'kb_articles_bm25_idx'
) AS score FROM kb_articles;
-- More negative score = more relevant
```

**Top-K pushdown (`default_limit`)**

Without top-K pushdown, the database must find all matches, score every one, sort them, then return only the top N. With `default_limit = 10`, the index calculates scores for only the top 10 most promising results before returning them. This is like asking a librarian "find me the 10 most relevant books" instead of "find all books, then tell me the top 10."

For more detailed reference on these concepts, see [lakebase_vector extension](/docs/extensions/lakebase-vector) and [lakebase_text extension](/docs/extensions/lakebase-text).

<Steps>

## Create a Neon project

You’ll need a Neon database to store your knowledge base articles, along with the associated vector and full-text indexes. Additionally, you’ll need the Neon AI Gateway to generate vector embeddings for semantic search.

Create the Next.js project and link it to a Neon project by running the following commands in your terminal:

```bash filename="Terminal"
npx create-next-app@16.4.6 next-lakebase-search --yes
cd next-lakebase-search
neon link
```

Follow the prompts:

1. **Organization**: Select your Neon organization.
2. **Project**: Choose **Create new project** and name it `next-lakebase-search`.
3. **Region**: Choose **AWS US East (Ohio)** (`aws-us-east-2`), **AWS US East (N. Virginia)** (`aws-us-east-1`), **AWS Europe (Frankfurt)** (`aws-eu-central-1`), or **AWS Asia Pacific (Singapore)** (`aws-ap-southeast-1`). This guide uses US East (Ohio).
4. **Setup as code**: Accept **Manage this project's Neon setup as code**, then select **AI Gateway**. Postgres is always included.

The `neon link` command creates a `.env.local` file in your project root with `DATABASE_URL`, `NEON_AI_GATEWAY_BASE_URL`, and `NEON_AI_GATEWAY_TOKEN`. You'll use these variables in your code to connect to the database and the AI Gateway.

## Enable the Lakebase extensions

Enable the `lakebase_vector` and `lakebase_text` extensions in your database. They provide the index types for vector and BM25 search.

1. Open the [**SQL Editor**](/docs/get-started/query-with-neon-sql-editor) from the left sidebar in your Neon project dashboard.
2. Run the following command to enable both extensions:

   ```sql
   CREATE EXTENSION IF NOT EXISTS lakebase_vector CASCADE;
   CREATE EXTENSION IF NOT EXISTS lakebase_text CASCADE;
   ```

You can also enable the extensions from your terminal using `neon psql`:

```bash filename="Terminal"
neon psql -- -c "CREATE EXTENSION IF NOT EXISTS lakebase_vector CASCADE; CREATE EXTENSION IF NOT EXISTS lakebase_text CASCADE;"
```

[`neon psql`](/docs/cli/psql) connects to the project that `neon link` saved in your `.neon` file and runs the SQL command. It doesn't read `.env.local`.

<Admonition type="note">
The `CASCADE` keyword on `lakebase_vector` automatically installs the standard `pgvector` extension if it isn't already present, since `lakebase_vector` relies on standard `pgvector` data types.
</Admonition>

## Initialize the Next.js project

Now that your database is set up, run the following commands to install dependencies and configure the project:

```bash filename="Terminal"
npm install "@neondatabase/serverless@1.2.2" "openai@7.65.0" "dotenv@18.0.10"
npm install -D "tsx@4.23.15"
```

<Admonition type="note" title="Package versions">
The example code in this guide uses `openai@7.65.0`, `next@16.4.6`, and `@neondatabase/serverless@1.2.2`. If you use a different version, check for any breaking changes in the APIs.
</Admonition>

## Create the database schema and seed script

You will need a table to store your knowledge base articles, along with columns for vector embeddings and full-text search.

<Admonition type="tip" title="Create indexes after inserting data">
Both `lakebase_ann` and `lakebase_bm25` compute statistics at index build time. Building the index *after* you load your initial data gives accurate BM25 scoring (which relies on corpus-wide statistics) and better vector partitioning.
</Admonition>

Create a `scripts` folder in the root of your project, and add a `seed.ts` file:

```typescript shouldWrap filename="scripts/seed.ts"
import { config } from 'dotenv';
import { neon } from '@neondatabase/serverless';
import OpenAI from 'openai';

config({ path: '.env.local' });

const sql = neon(process.env.DATABASE_URL!);
const openai = new OpenAI({
  apiKey: process.env.NEON_AI_GATEWAY_TOKEN,
  baseURL: `${process.env.NEON_AI_GATEWAY_BASE_URL}/v1`,
});

const articles = [
  {
    title: 'How to reset your password',
    category: 'Account',
    content: 'If you forgot your password, click the "Forgot Password" link on the login page. You will receive an email with a secure reset link. Passwords must be at least 12 characters long.'
  },
  {
    title: 'Understanding Database Branching',
    category: 'Engineering',
    content: 'Neon branching allows you to instantly copy your database copy-on-write. This is perfect for testing schema migrations or running CI/CD pipelines without affecting production.'
  },
  {
    title: 'PostgreSQL Full-Text Search Guide',
    category: 'Engineering',
    content: 'Standard Postgres uses GIN indexes for text search. However, the lakebase_text extension introduces the lakebase_bm25 index, offering true BM25 scoring and top-K pushdown for faster queries.'
  },
  {
    title: 'Billing and Subscription Tiers',
    category: 'Billing',
    content: 'We offer a Free Tier for hobbyists, a Pro Tier for growing applications, and Custom Enterprise plans. Usage is billed based on active compute time and storage.'
  }
];

async function seed() {
  console.log('Creating table...');
  await sql`
    CREATE TABLE IF NOT EXISTS kb_articles (
      id SERIAL PRIMARY KEY,
      title TEXT NOT NULL,
      content TEXT NOT NULL,
      category TEXT NOT NULL,
      embedding VECTOR(1024),
      content_tsv TSVECTOR GENERATED ALWAYS AS (to_tsvector('english', title || ' ' || content)) STORED
    );
  `;

  console.log('Clearing existing data...');
  await sql`TRUNCATE kb_articles RESTART IDENTITY;`;

  console.log('Embedding and inserting articles...');
  for (const article of articles) {
    const { data } = await openai.embeddings.create({
      model: 'qwen3-embedding-0-6b',
      input: article.title + ' ' + article.content,
      encoding_format: 'float',
    });

    await sql`
      INSERT INTO kb_articles (title, category, content, embedding)
      VALUES (
        ${article.title},
        ${article.category},
        ${article.content},
        ${JSON.stringify(data[0].embedding)}::vector
      )
    `;
  }

  console.log('Building Vector and BM25 Indexes...');

  // Create lakebase_ann vector index using cosine similarity
  await sql`
    CREATE INDEX IF NOT EXISTS kb_articles_ann_idx
    ON kb_articles USING lakebase_ann (embedding vector_cosine_ops);
  `;

  // Create lakebase_bm25 text index for BM25 relevance scoring
  await sql`
    CREATE INDEX IF NOT EXISTS kb_articles_bm25_idx
    ON kb_articles USING lakebase_bm25 (content_tsv tsvector_bm25_ops)
    WITH (default_limit = 10);
  `;

  console.log('✅ Database seeded successfully.');
}

seed().catch(console.error);
```

Run the script to populate your database:

```bash filename="Terminal"
npx tsx scripts/seed.ts
```

Notice the `WITH (default_limit = 10)` parameter on the text index. This tells Postgres to only calculate the top 10 results from the index before applying query limits. This is the "top-K pushdown" feature that makes `lakebase_text` fast.

## Create server actions for search queries

You will create two server actions: one for vector search and one for keyword search. These actions will be responsible for querying the database using the appropriate index based on the user's selection.

Create a file named `app/actions.ts` and add the following code:

```typescript shouldWrap filename="app/actions.ts"
'use server';

import { neon } from '@neondatabase/serverless';
import OpenAI from 'openai';

const sql = neon(process.env.DATABASE_URL!);
const openai = new OpenAI({
  apiKey: process.env.NEON_AI_GATEWAY_TOKEN,
  baseURL: `${process.env.NEON_AI_GATEWAY_BASE_URL}/v1`,
});

export type SearchResult = {
  id: number;
  title: string;
  category: string;
  content: string;
  score: number;
};

export async function vectorSearch(query: string, limit = 3): Promise<SearchResult[]> {
  if (!query) return [];

  // Convert user query to vector embedding
  const { data } = await openai.embeddings.create({
    model: 'qwen3-embedding-0-6b',
    input: query,
    encoding_format: 'float',
  });
  const queryEmbedding = data[0].embedding;

  // Query using the standard pgvector <=> (cosine distance) operator
  const results = await sql`
    SELECT id, title, category, content,
           (embedding <=> ${JSON.stringify(queryEmbedding)}::vector) AS score -- <=> returns cosine distance (0 = identical, 2 = opposite)
    FROM kb_articles
    ORDER BY score ASC
    LIMIT ${limit}
  `;

  return results as SearchResult[];
}

export async function keywordSearch(query: string, limit = 3): Promise<SearchResult[]> {
  if (!query) return [];

  // Query using the lakebase_text <@> operator and to_bm25query function
  const results = await sql`
    SELECT id, title, category, content, score FROM (
      SELECT id, title, category, content,
             (content_tsv <@> to_bm25query(
               to_tsvector('english', ${query}),
               'kb_articles_bm25_idx'
             )) AS score
      FROM kb_articles
    ) AS scored
    WHERE score < 0 -- Drop articles with no matching terms
    ORDER BY score ASC, id
    LIMIT ${limit}
  `;

  return results as SearchResult[];
}
```

### How the queries work

When a user submits a search query, the application decides whether to use `vectorSearch` or `keywordSearch` based on the selected option. Each search type works differently:

#### Vector search

1. **Embedding generation:** The server action creates an embedding for the user's query using the `qwen3-embedding-0-6b` model served through the Neon AI Gateway's OpenAI-compatible endpoint.
2. **Similarity calculation:** The `<=>` operator computes the cosine distance between the query embedding and the stored document embeddings.
3. **Result ordering:** Results are sorted by `score ASC`, meaning documents with the lowest distance (highest similarity) appear first.

#### Keyword search

1. **BM25 scoring:** The server action uses the `<@>` operator from the `lakebase_text` extension to calculate BM25 relevance between the query and the `content_tsv` column.
2. **Query conversion:** The `to_bm25query()` function transforms the user's query into a format optimized for BM25 scoring.
3. **Filtering:** Articles that share no terms with the query score exactly `0`, so `WHERE score < 0` drops them. This is required because a `lakebase_bm25` index scan is allowed to omit rows that score `0`, so you cannot depend on those rows being returned.
4. **Result ordering:** Results are sorted by `score ASC`. This is necessary because `<@>` returns a **negative BM25 score** where lower (more negative) values indicate higher relevance.

## Build the Next.js frontend

Create a simple user interface in `app/page.tsx` that allows users to enter a search query, select the search mode (vector or keyword), and display the results.

```tsx shouldWrap filename="app/page.tsx"
'use client';

import { useState } from 'react';
import { vectorSearch, keywordSearch, type SearchResult } from './actions';

export default function Home() {
  const [query, setQuery] = useState('');
  const [mode, setMode] = useState<'vector' | 'keyword'>('vector');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);

  const performSearch = async (searchQuery: string, searchMode: 'vector' | 'keyword') => {
    if (!searchQuery.trim()) return;

    setIsSearching(true);
    try {
      if (searchMode === 'vector') {
        const res = await vectorSearch(searchQuery);
        setResults(res);
      } else {
        const res = await keywordSearch(searchQuery);
        setResults(res);
      }
    } catch (error) {
      console.error("Search failed:", error);
    } finally {
      setIsSearching(false);
    }
  };

  const handleModeChange = (newMode: 'vector' | 'keyword') => {
    setMode(newMode);
    if (query.trim()) {
      performSearch(query, newMode);
    }
  };

  return (
    <main className="min-h-screen bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-3xl mx-auto space-y-8">
        <div className="text-center">
          <h1 className="text-3xl font-extrabold text-gray-900 sm:text-4xl">
            Knowledge Base
          </h1>
          <p className="mt-4 text-lg text-gray-500">
            Powered by Neon Lakebase Search (Vector + BM25)
          </p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            performSearch(query, mode);
          }}
          className="bg-white p-6 rounded-lg shadow-sm border space-y-4"
        >
          <div className="flex gap-4">
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Ask a question or search keywords..."
              className="flex-1 rounded-md border-gray-300 border p-3 focus:ring-blue-500 focus:border-blue-500 text-black"
              required
            />
            <button
              type="submit"
              disabled={isSearching}
              className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-3 rounded-md font-medium disabled:opacity-50"
            >
              {isSearching ? 'Searching...' : 'Search'}
            </button>
          </div>

          <div className="flex items-center gap-6 justify-center pt-2">
            <label className="flex items-center gap-2 cursor-pointer text-gray-700">
              <input
                type="radio"
                name="mode"
                value="vector"
                checked={mode === 'vector'}
                onChange={() => handleModeChange('vector')}
                className="text-blue-600 focus:ring-blue-500"
              />
              Semantic Vector Search
            </label>
            <label className="flex items-center gap-2 cursor-pointer text-gray-700">
              <input
                type="radio"
                name="mode"
                value="keyword"
                checked={mode === 'keyword'}
                onChange={() => handleModeChange('keyword')}
                className="text-blue-600 focus:ring-blue-500"
              />
              BM25 Keyword Search
            </label>
          </div>
        </form>

        <div className="space-y-4">
          {results.length > 0 ? (
            results.map((result) => (
              <div key={result.id} className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
                <div className="flex justify-between items-start mb-2">
                  <h3 className="text-xl font-semibold text-gray-900">{result.title}</h3>
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                    {result.category}
                  </span>
                </div>
                <p className="text-gray-600 mb-4">{result.content}</p>
                <div className="text-xs text-gray-400 font-mono bg-gray-50 inline-block px-2 py-1 rounded">
                  {mode === 'vector' ? 'Cosine distance: ' : 'BM25 score: '}
                  {result.score.toFixed(4)}
                </div>
              </div>
            ))
          ) : (
            query && !isSearching && (
              <p className="text-center text-gray-500 py-8">No results found.</p>
            )
          )}
        </div>
      </div>
    </main>
  );
}
```

The UI consists of a search input, a toggle for selecting the search mode (vector or keyword), and a results section that displays the search results returned from the server actions. Each result shows the article title, category, content snippet, and the relevance score (cosine distance for vector search or BM25 score for keyword search).

## Run and test the application

Start your Next.js development server:

```bash filename="Terminal"
npm run dev
```

Open `http://localhost:3000` in your browser. You can now test how the two different search algorithms behave:

1. **Test Semantic vector search:**
   Select _Semantic Vector Search_ and search for: `"How do I safely duplicate my database?"`
   Even though the exact words "duplicate" and "safely" might not be in the articles, the vector search understands the _meaning_ and returns the "Understanding Database Branching" article first. The remaining results are weaker matches, which is why their cosine distances are higher.

   ![Vector Search Result](https://cdn.neonapi.io/public/guides/lakebase-vector-search-result.png)

2. **Test BM25 keyword search:**
   Select _BM25 Keyword Search_ and search for: `"password reset"`
   Keyword search is good at exact term matches. It skips unrelated articles and returns the "How to reset your password" article with a strong BM25 score, while ignoring the branching and billing articles that don't contain those keywords.

   ![BM25 Search Result](https://cdn.neonapi.io/public/guides/lakebase-bm25-search-result.png)

</Steps>

## Extending this guide

This guide covered creating indexes and querying with the `<=>` and `<@>` operators. Both extensions have more tuning options that matter as your dataset grows:

- **Vector index tuning:** Use `build_mode = 'quality'` for better recall when you can allow a longer index build. The extension chooses the number of `lists` from the number of vectors by default, or you can set a value such as `lists = '16'`. Tune `lakebase_ann.probes` to meet your recall target, and leave `lakebase_ann.epsilon` set to `auto`. See [The `lakebase_vector` extension](/docs/extensions/lakebase-vector) for details.
- **Text search tuning:** Adjust `lakebase_bm25.default_limit` to control how many results the index returns, enable `lakebase_bm25.prefilter` to prune the search space before BM25 scoring on filtered queries, and tune BM25 parameters (`k1`, `b`) stored directly in the index. See [The `lakebase_text` extension](/docs/extensions/lakebase-text) for details.
- **Concurrent index management:** Both extensions support `CREATE INDEX CONCURRENTLY` and `REINDEX INDEX CONCURRENTLY` for rebuilding indexes without blocking reads and writes.

## Conclusion

You've built semantic and keyword search that runs entirely inside Lakebase Postgres, without a separate search engine or vector database. Because the indexes live in storage, they're available right after a cold start and on every branch you create. Next, try the tuning options above on a larger dataset.

## Source code

The complete source code for this example is on GitHub. It adds styling and Shadcn UI components to the code in this guide but keeps the same database and search logic.

<DetailIconCards>
<a href="https://github.com/dhanushreddy291/nextjs-lakebase-search-example" description="Complete source code for the Next.js Lakebase Search example" icon="github">Lakebase Search Example Repository</a>
</DetailIconCards>

## Resources

- [Lakebase Search](/docs/ai/lakebase-search)
- [Get started with Lakebase Search](/docs/ai/lakebase-search-get-started)
- [The `lakebase_vector` extension](/docs/extensions/lakebase-vector)
- [The `lakebase_text` extension](/docs/extensions/lakebase-text)
- [Neon AI Gateway](/docs/ai-gateway/overview)
- [Embeddings](/docs/ai-gateway/embeddings)

<NeedHelp />
