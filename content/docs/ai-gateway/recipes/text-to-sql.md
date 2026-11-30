---
title: Text-to-SQL
subtitle: Turn natural language into guarded read-only queries on Neon Postgres
summary: >-
  Build a natural-language-to-SQL pipeline on Neon Postgres and Neon AI Gateway.
  Introspect the schema, generate a typed query, validate it in your app, and run
  it as a read-only role inside a read-only transaction.
enableTableOfContents: true
updatedOn: '2026-11-30T07:55:33.158Z'
---

Text-to-SQL lets people ask questions about data in plain language and get an answer without writing a query. A model can draft the SQL, but it should never receive a connection that can change data. The pipeline on this page introspects the live schema, generates a typed `{ sql, explanation }` object, validates the SQL in your app, and executes it with layered read-only guardrails.

This recipe focuses on the query pipeline itself. For a complete Slack bot that adds chat handling, conversation state, and charts on top of the same idea, see [Build a data-driven AI assistant on Slack with Vercel AI SDK and Neon read replicas](/guides/ai-sdk-neon-data-assistant).

## Setup

Install the SDKs for the tabs you want to run:

```bash
npm install ai@7 @neon/ai-sdk-provider openai @mastra/core zod pg dotenv
```

```bash
pip install openai psycopg[binary] pydantic python-dotenv
```

Then set these environment variables. See [Get started](/docs/ai-gateway/get-started) for how to obtain them.

```bash
NEON_AI_GATEWAY_TOKEN=nt_live_...
NEON_AI_GATEWAY_BASE_URL=https://br-winter-pond-aptw82ef-api.ai.c-2.us-east-2.aws.neon.tech
```

Add `READONLY_DATABASE_URL` for the `ai_reader` role you create below.

## Sample schema and read-only role

Create three tables and seed them with fake data. Run this as the project owner, on the branch you want to query:

```sql
DROP TABLE IF EXISTS orders;
DROP TABLE IF EXISTS products;
DROP TABLE IF EXISTS customers;

CREATE TABLE customers (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name text NOT NULL,
  email text NOT NULL UNIQUE,
  country text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE products (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name text NOT NULL,
  category text NOT NULL,
  unit_price_cents integer NOT NULL
);

CREATE TABLE orders (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  customer_id integer NOT NULL REFERENCES customers (id),
  product_id integer NOT NULL REFERENCES products (id),
  quantity integer NOT NULL,
  total_cents integer NOT NULL,
  status text NOT NULL,
  ordered_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO customers (name, email, country, created_at)
VALUES
  ('Alex Lopez', 'alex.lopez@example.com', 'US', now() - interval '400 days'),
  ('Zhang Kai', 'zhang.kai@example.com', 'SG', now() - interval '300 days'),
  ('Dana Smith', 'dana.smith@example.com', 'GB', now() - interval '200 days');

INSERT INTO products (name, category, unit_price_cents)
VALUES
  ('Starter plan', 'subscription', 1900),
  ('Team plan', 'subscription', 6900),
  ('Scale plan', 'subscription', 29900),
  ('Priority support', 'service', 4900),
  ('Extra storage', 'add-on', 1200);

INSERT INTO orders (customer_id, product_id, quantity, total_cents, status, ordered_at)
VALUES
  (1, 2, 1, 6900, 'paid', now() - interval '45 days'),
  (1, 4, 1, 4900, 'paid', now() - interval '10 days'),
  (2, 3, 1, 29900, 'paid', now() - interval '5 days'),
  (2, 5, 3, 3600, 'paid', now() - interval '2 days'),
  (3, 1, 1, 1900, 'paid', now() - interval '30 days'),
  (3, 2, 1, 6900, 'refunded', now() - interval '1 day'),
  (3, 4, 2, 9800, 'paid', now() - interval '20 days');
```

Create a login role that can read those tables and nothing else. The role also gets a read-only default transaction and a five-second statement timeout, so a connection that skips your app checks still can't write or run indefinitely:

```sql
CREATE ROLE ai_reader LOGIN PASSWORD 'AbC123dEf!9';

GRANT USAGE ON SCHEMA public TO ai_reader;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO ai_reader;

ALTER ROLE ai_reader SET default_transaction_read_only = on;
ALTER ROLE ai_reader SET statement_timeout = '5s';
```

Build the connection string for that role, with `sslmode` and `channel_binding` enabled:

```text
postgresql://ai_reader:AbC123dEf!9@ep-cool-darkness-123456.us-east-2.aws.neon.tech/dbname?sslmode=require&channel_binding=require
```

Set it as `READONLY_DATABASE_URL` in `.env` and confirm the role can read:

```bash
psql "$READONLY_DATABASE_URL" -c "select count(*) from orders;"
```

In production, point `READONLY_DATABASE_URL` at a [Neon read replica](/docs/introduction/read-replicas) instead of the primary compute. A replica serves reads from the same storage on its own compute, so analytics scans don't compete with writes on the primary. Create one with `neon branches add-compute <branch-id> --type read_only` and copy its connection string from the **Connect** panel.

`GRANT SELECT ON ALL TABLES` covers the tables that exist when you run it. If you add tables later, grant `SELECT` on them too, or set default privileges for the role.

## Build the query pipeline

Each request runs four steps:

1. Read the table and column names from `information_schema`.
2. Ask a model for a `sql` statement and a short `explanation`, using structured output.
3. Reject anything that isn't a single read-only statement.
4. Run the query inside `BEGIN TRANSACTION READ ONLY`, with a statement timeout and a row cap.

### Introspect the schema

Send the model only the schema it needs. This query returns the public tables in a stable order:

```sql
SELECT table_name, column_name, data_type
FROM information_schema.columns
WHERE table_schema = 'public'
ORDER BY table_name, ordinal_position;
```

Format the rows as lines such as `orders.total_cents integer` and put them in the prompt. Excluding views and tables the reader role can't access keeps the prompt small and reduces invalid queries.

### Generate a typed query

The examples use `gpt-5-mini` and a schema with two fields: `sql` and `explanation`. The system prompt tells the model to return one `SELECT` or `WITH` statement, use only columns from the schema, and omit the trailing semicolon. Structured output makes the response parseable without a second extraction step. See [Structured output](/docs/ai-gateway/recipes/structured-output) for the schema options on each SDK.

### Validate the SQL

Treat model output as untrusted input. The TypeScript implementations use this check before a query reaches Postgres:

```typescript shouldWrap
const FORBIDDEN_KEYWORDS =
  /\b(insert|update|delete|drop|alter|truncate|copy|grant|revoke|create|merge|call|vacuum|analyze|comment|reindex|refresh|set|reset|discard|listen|notify|load|lock|into)\b/i;

function validateSql(sql: string): string {
  const statement = sql.trim().replace(/;+\s*$/, '');

  if (!/^(select|with)\b/i.test(statement)) {
    throw new Error('Only SELECT and WITH statements are allowed.');
  }
  if (statement.includes(';')) {
    throw new Error('Multiple statements are not allowed.');
  }

  const forbidden = statement.match(FORBIDDEN_KEYWORDS);
  if (forbidden) {
    throw new Error(`Forbidden keyword: ${forbidden[0]}`);
  }

  return statement;
}
```

The check rejects non-`SELECT` and non-`WITH` statements, any semicolon inside the statement, and keywords such as `INSERT`, `UPDATE`, `DELETE`, `DROP`, `ALTER`, `TRUNCATE`, `COPY`, and `GRANT`. It also blocks `SELECT INTO`, which can create a table. The keyword check can reject a harmless string literal that contains one of those words. That's an acceptable tradeoff for an analytics path.

### Execute in a read-only transaction

Run the validated statement in a transaction that Postgres enforces as read-only, and wrap it in an outer `LIMIT` so the model can't return an unbounded result:

```typescript shouldWrap
const client = await pool.connect();
try {
  await client.query('BEGIN TRANSACTION READ ONLY');
  await client.query("SET LOCAL statement_timeout = '5000'");
  const { rows } = await client.query(`SELECT * FROM (${sql}) AS capped LIMIT 100`);
  await client.query('COMMIT');
  return rows;
} catch (error) {
  await client.query('ROLLBACK');
  throw error;
} finally {
  client.release();
}
```

The read-only transaction blocks writes even if validation misses something. The row wrapper caps the response at 100 rows. The role's `default_transaction_read_only` setting covers connections that don't open a transaction explicitly, and its `statement_timeout` covers queries that don't set one locally.

### Complete implementations

Each tab runs the full pipeline: introspect, generate, validate, execute, and print the rows. Change the `question` value to try other analytics prompts.

<CodeTabs labels={["AI SDK", "TypeScript (OpenAI SDK)", "Python (OpenAI SDK)", "Mastra"]}>

```typescript shouldWrap
import 'dotenv/config';
import { neon } from '@neon/ai-sdk-provider';
import { generateText, Output } from 'ai';
import { z } from 'zod';
import pg from 'pg';

const pool = new pg.Pool({ connectionString: process.env.READONLY_DATABASE_URL });

async function introspectSchema(): Promise<string> {
  const { rows } = await pool.query<{
    table_name: string;
    column_name: string;
    data_type: string;
  }>(`
    SELECT table_name, column_name, data_type
    FROM information_schema.columns
    WHERE table_schema = 'public'
    ORDER BY table_name, ordinal_position
  `);

  return rows.map((row) => `${row.table_name}.${row.column_name} ${row.data_type}`).join('\n');
}

const FORBIDDEN_KEYWORDS =
  /\b(insert|update|delete|drop|alter|truncate|copy|grant|revoke|create|merge|call|vacuum|analyze|comment|reindex|refresh|set|reset|discard|listen|notify|load|lock|into)\b/i;

function validateSql(sql: string): string {
  const statement = sql.trim().replace(/;+\s*$/, '');

  if (!/^(select|with)\b/i.test(statement)) {
    throw new Error('Only SELECT and WITH statements are allowed.');
  }
  if (statement.includes(';')) {
    throw new Error('Multiple statements are not allowed.');
  }

  const forbidden = statement.match(FORBIDDEN_KEYWORDS);
  if (forbidden) {
    throw new Error(`Forbidden keyword: ${forbidden[0]}`);
  }

  return statement;
}

async function runReadOnly(sql: string): Promise<Record<string, unknown>[]> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN TRANSACTION READ ONLY');
    await client.query("SET LOCAL statement_timeout = '5000'");
    const { rows } = await client.query(`SELECT * FROM (${sql}) AS capped LIMIT 100`);
    await client.query('COMMIT');
    return rows;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

const schema = await introspectSchema();
const question = 'Which customer has spent the most on paid orders, and how much did they spend?';

const { output } = await generateText({
  model: neon('gpt-5-mini'),
  system:
    'You write read-only PostgreSQL queries. Use only tables and columns from the schema. Return a single SELECT or WITH statement. Do not include a trailing semicolon. Add ORDER BY and LIMIT when they make the result deterministic.',
  prompt: `Schema:\n${schema}\n\nQuestion: ${question}`,
  output: Output.object({
    schema: z.object({
      sql: z.string(),
      explanation: z.string(),
    }),
  }),
});

const statement = validateSql(output.sql);
const rows = await runReadOnly(statement);

console.log('SQL:', statement);
console.log('Explanation:', output.explanation);
console.table(rows);

await pool.end();
```

```typescript shouldWrap
import 'dotenv/config';
import OpenAI from 'openai';
import pg from 'pg';

const client = new OpenAI({
  apiKey: process.env.NEON_AI_GATEWAY_TOKEN,
  baseURL: `${process.env.NEON_AI_GATEWAY_BASE_URL}/v1`,
});

const pool = new pg.Pool({ connectionString: process.env.READONLY_DATABASE_URL });

const FORBIDDEN_KEYWORDS =
  /\b(insert|update|delete|drop|alter|truncate|copy|grant|revoke|create|merge|call|vacuum|analyze|comment|reindex|refresh|set|reset|discard|listen|notify|load|lock|into)\b/i;

function validateSql(sql: string): string {
  const statement = sql.trim().replace(/;+\s*$/, '');

  if (!/^(select|with)\b/i.test(statement)) {
    throw new Error('Only SELECT and WITH statements are allowed.');
  }
  if (statement.includes(';')) {
    throw new Error('Multiple statements are not allowed.');
  }

  const forbidden = statement.match(FORBIDDEN_KEYWORDS);
  if (forbidden) {
    throw new Error(`Forbidden keyword: ${forbidden[0]}`);
  }

  return statement;
}

function textOf(content: unknown): string {
  if (typeof content === 'string') return content;
  if (!Array.isArray(content)) return '';
  return content
    .filter((block) => block?.type === 'text' && typeof block.text === 'string')
    .map((block) => block.text)
    .join('');
}

async function introspectSchema(): Promise<string> {
  const { rows } = await pool.query<{
    table_name: string;
    column_name: string;
    data_type: string;
  }>(`
    SELECT table_name, column_name, data_type
    FROM information_schema.columns
    WHERE table_schema = 'public'
    ORDER BY table_name, ordinal_position
  `);

  return rows.map((row) => `${row.table_name}.${row.column_name} ${row.data_type}`).join('\n');
}

const schema = await introspectSchema();

const response = await client.chat.completions.create({
  model: 'gpt-5-mini',
  messages: [
    {
      role: 'system',
      content:
        'You write read-only PostgreSQL queries. Use only tables and columns from the schema. Return a single SELECT or WITH statement. Do not include a trailing semicolon.',
    },
    {
      role: 'user',
      content: `Schema:\n${schema}\n\nQuestion: Which products generated the most revenue from paid orders?`,
    },
  ],
  response_format: {
    type: 'json_schema',
    json_schema: {
      name: 'sql_query',
      strict: true,
      schema: {
        type: 'object',
        properties: {
          sql: { type: 'string' },
          explanation: { type: 'string' },
        },
        required: ['sql', 'explanation'],
        additionalProperties: false,
      },
    },
  },
  max_tokens: 2000,
});

const generated = JSON.parse(textOf(response.choices[0].message.content)) as {
  sql: string;
  explanation: string;
};

const statement = validateSql(generated.sql);

const connection = await pool.connect();
try {
  await connection.query('BEGIN TRANSACTION READ ONLY');
  await connection.query("SET LOCAL statement_timeout = '5000'");
  const { rows } = await connection.query(`SELECT * FROM (${statement}) AS capped LIMIT 100`);
  await connection.query('COMMIT');

  console.log('SQL:', statement);
  console.log('Explanation:', generated.explanation);
  console.table(rows);
} catch (error) {
  await connection.query('ROLLBACK');
  throw error;
} finally {
  connection.release();
  await pool.end();
}
```

```python shouldWrap
import os
import re

import psycopg
from dotenv import load_dotenv
from openai import OpenAI
from pydantic import BaseModel

load_dotenv()

client = OpenAI(
    api_key=os.environ['NEON_AI_GATEWAY_TOKEN'],
    base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/v1",
)

FORBIDDEN_KEYWORDS = re.compile(
    r'\b(insert|update|delete|drop|alter|truncate|copy|grant|revoke|create|merge|call|vacuum|analyze|comment|reindex|refresh|set|reset|discard|listen|notify|load|lock|into)\b',
    re.IGNORECASE,
)


def validate_sql(sql: str) -> str:
    statement = sql.strip().rstrip(';').strip()
    if not re.match(r'^(select|with)\b', statement, re.IGNORECASE):
        raise ValueError('Only SELECT and WITH statements are allowed.')
    if ';' in statement:
        raise ValueError('Multiple statements are not allowed.')
    forbidden = FORBIDDEN_KEYWORDS.search(statement)
    if forbidden:
        raise ValueError(f'Forbidden keyword: {forbidden.group(0)}')
    return statement


class Query(BaseModel):
    sql: str
    explanation: str


with psycopg.connect(os.environ['READONLY_DATABASE_URL']) as conn:
    with conn.cursor() as cur:
        cur.execute(
            """
            SELECT table_name, column_name, data_type
            FROM information_schema.columns
            WHERE table_schema = 'public'
            ORDER BY table_name, ordinal_position
            """
        )
        schema = '\n'.join(
            f'{table}.{column} {data_type}'
            for table, column, data_type in cur.fetchall()
        )

response = client.chat.completions.parse(
    model='gpt-5-mini',
    messages=[
        {
            'role': 'system',
            'content': 'You write read-only PostgreSQL queries. Use only tables and columns from the schema. Return a single SELECT or WITH statement. Do not include a trailing semicolon.',
        },
        {
            'role': 'user',
            'content': f'Schema:\n{schema}\n\nQuestion: Which countries do our customers come from, and how many customers are in each?',
        },
    ],
    response_format=Query,
    max_tokens=2000,
)

query = response.choices[0].message.parsed
assert query is not None
statement = validate_sql(query.sql)

with psycopg.connect(os.environ['READONLY_DATABASE_URL'], autocommit=True) as conn:
    with conn.cursor() as cur:
        cur.execute('BEGIN TRANSACTION READ ONLY')
        cur.execute("SET LOCAL statement_timeout = '5000'")
        cur.execute(f'SELECT * FROM ({statement}) AS capped LIMIT 100')
        columns = [description.name for description in cur.description]
        rows = cur.fetchall()
        cur.execute('COMMIT')

print('SQL:', statement)
print('Explanation:', query.explanation)
print(columns)
for row in rows:
    print(row)
```

```typescript shouldWrap
import 'dotenv/config';
import { Agent } from '@mastra/core/agent';
import { neon } from '@neon/ai-sdk-provider';
import { z } from 'zod';
import pg from 'pg';

const pool = new pg.Pool({ connectionString: process.env.READONLY_DATABASE_URL });

const { rows } = await pool.query<{
  table_name: string;
  column_name: string;
  data_type: string;
}>(`
  SELECT table_name, column_name, data_type
  FROM information_schema.columns
  WHERE table_schema = 'public'
  ORDER BY table_name, ordinal_position
`);

const schema = rows.map((row) => `${row.table_name}.${row.column_name} ${row.data_type}`).join('\n');

const FORBIDDEN_KEYWORDS =
  /\b(insert|update|delete|drop|alter|truncate|copy|grant|revoke|create|merge|call|vacuum|analyze|comment|reindex|refresh|set|reset|discard|listen|notify|load|lock|into)\b/i;

function validateSql(sql: string): string {
  const statement = sql.trim().replace(/;+\s*$/, '');

  if (!/^(select|with)\b/i.test(statement)) {
    throw new Error('Only SELECT and WITH statements are allowed.');
  }
  if (statement.includes(';')) {
    throw new Error('Multiple statements are not allowed.');
  }

  const forbidden = statement.match(FORBIDDEN_KEYWORDS);
  if (forbidden) {
    throw new Error(`Forbidden keyword: ${forbidden[0]}`);
  }

  return statement;
}

const sqlAgent = new Agent({
  id: 'text-to-sql',
  name: 'Text to SQL',
  instructions:
    'You write read-only PostgreSQL queries. Use only tables and columns from the schema. Return a single SELECT or WITH statement. Do not include a trailing semicolon.',
  model: neon('gpt-5-mini'),
});

const result = await sqlAgent.generate(
  `Schema:\n${schema}\n\nQuestion: How many orders are still paid, and what is their total value in dollars?`,
  {
    structuredOutput: {
      schema: z.object({
        sql: z.string(),
        explanation: z.string(),
      }),
    },
  },
);

const generated = result.object as { sql: string; explanation: string };
const statement = validateSql(generated.sql);

const connection = await pool.connect();
try {
  await connection.query('BEGIN TRANSACTION READ ONLY');
  await connection.query("SET LOCAL statement_timeout = '5000'");
  const { rows: output } = await connection.query(
    `SELECT * FROM (${statement}) AS capped LIMIT 100`,
  );
  await connection.query('COMMIT');

  console.log('SQL:', statement);
  console.log('Explanation:', generated.explanation);
  console.table(output);
} catch (error) {
  await connection.query('ROLLBACK');
  throw error;
} finally {
  connection.release();
  await pool.end();
}
```

</CodeTabs>

## Security checklist

No single check is enough. The pipeline uses five layers, and each one still works if the layer above it fails:

- **App validation.** Reject statements that don't start with `SELECT` or `WITH`, contain a semicolon, or include a write keyword. This is the fastest layer, and the only one that gives the user a clear error before a query reaches the database.
- **Read-only transaction.** `BEGIN TRANSACTION READ ONLY` makes Postgres reject writes for the duration of the query, including writes that app validation misses.
- **Read-only role.** `ai_reader` has `SELECT` only, `default_transaction_read_only = on`, and no DDL or DML privileges. A leaked connection string can read the tables you granted, not change them.
- **Read replica.** In production, the role connects to a [read replica](/docs/introduction/read-replicas), so long analytics queries never consume primary compute.
- **Statement timeout and row cap.** `statement_timeout` stops runaway queries at the app and role level, and the outer `LIMIT 100` caps the response size.

Keep the model's user-facing role separate from the role that writes to your application. If a query needs writes, run it through a reviewed API path, not the text-to-SQL endpoint.

## Gateway notes

Neon AI Gateway enforces a 200,000 token-per-minute soft limit for input and output tokens, and a $20 per day spend cap by default. Large text-to-SQL prompts with a full schema can hit the input limit when several requests run at once. If you receive a `429`, queue or retry the request, and see [Rate limits](/docs/ai-gateway/models#rate-limits) for the current limits.

Structured output support varies by model. Check the `features.structured_output` field in the [model catalog](/docs/ai-gateway/models) before you switch models.

## Next steps

- [AI Gateway recipes](/docs/ai-gateway/recipes): more end-to-end patterns
- [Structured output](/docs/ai-gateway/recipes/structured-output): the schema formats behind the `{ sql, explanation }` object
- [Neon read replicas](/docs/introduction/read-replicas): isolate analytics queries from the primary compute
- [Build a data-driven AI assistant on Slack](/guides/ai-sdk-neon-data-assistant): add chat handling and charts to this pipeline

<NeedHelp/>
