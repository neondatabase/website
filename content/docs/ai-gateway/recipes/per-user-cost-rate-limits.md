---
title: Per-user cost and rate limits
subtitle: Enforce request and USD budget limits for each user before inference, then record what the request cost
summary: >-
  Add per-user RPM limits, monthly USD budgets, and a cost ledger to Neon AI
  Gateway with Postgres advisory locks and live model pricing from
  neon.com/models.json, with complete examples for the AI SDK, TypeScript, and
  Python.
enableTableOfContents: true
updatedOn: '2026-11-30T08:59:09.307Z'
---

Neon AI Gateway enforces limits per account: 200,000 input tokens per minute, 200,000 output tokens per minute, and a $20 per day spend cap by default. Both TPM values are soft limits you can ask to raise, and the daily cap can vary by account. Those limits stop one runaway integration from draining your prepaid credits. They can't tell your users apart, so a single user can use the whole daily cap before anyone else sends a request.

This recipe adds a per-user layer on top of the account limits: a requests-per-minute limit, a monthly USD budget, and a ledger of what each request actually cost. You check the quota before inference and record the measured cost after it, so the next request sees the spend. The pattern is framework-agnostic: any server that can reach Postgres and the gateway can run it.

The limits the code enforces have the same shape as the account caps above, but they count per user instead of per account. One busy user's spend no longer eats into everyone else's headroom or blocks their requests.

For a full proxy on [Neon Functions](/docs/compute/functions/overview) with Managed Better Auth, JWT verification, Hono routes, and streamed responses, see [Build an LLM proxy with Neon Functions, Neon AI Gateway, and Managed Better Auth](/guides/llm-proxy-neon-functions). That guide covers authentication and streaming. This page covers the quota math and the cost ledger.

## How the guard works

Each request goes through three steps:

1. **Reserve.** A single Postgres function takes a per-user advisory lock, checks the current minute's request count and the month's recorded spend, and either allows the request or returns a reason. The lock is released when the statement commits, before you call the model.
2. **Call the gateway.** Make the request with an output token cap, so one response can't spend an unbounded amount of the remaining budget.
3. **Record.** Price the response from its token counts and insert a row into the usage ledger. The next reservation for that user sees the new spend.

Reserving before the call is what makes the limit hold under concurrency. Recording after the call is what keeps the budget honest: you bill actual usage, not an estimate.

## Create the quota tables

Three tables hold the state. `user_ai_quotas` keeps one row per user. `ai_rate_limit_windows` keeps one row per user per minute. `ai_usage_ledger` is append-only and holds the cost of every completed request.

```sql
CREATE TABLE user_ai_quotas (
  user_id TEXT PRIMARY KEY,
  rpm_limit INT NOT NULL,
  monthly_budget_usd NUMERIC(10, 6) NOT NULL
);

CREATE TABLE ai_rate_limit_windows (
  user_id TEXT NOT NULL,
  window_start TIMESTAMPTZ NOT NULL,
  request_count INT NOT NULL,
  PRIMARY KEY (user_id, window_start)
);

CREATE TABLE ai_usage_ledger (
  id BIGSERIAL PRIMARY KEY,
  user_id TEXT NOT NULL,
  model TEXT NOT NULL,
  input_tokens INT NOT NULL,
  output_tokens INT NOT NULL,
  cost_usd NUMERIC(12, 8) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX ai_usage_ledger_user_created_idx
  ON ai_usage_ledger (user_id, created_at);
```

`NUMERIC(12, 8)` holds a fraction of a cent with room to spare: a 20 input token and 200 output token request on `gpt-5-mini` costs about $0.000405. The index on `(user_id, created_at)` serves both the budget check and the reporting queries.

Seed a row when a user signs up. This example gives one test user 20 requests per minute and a $5 monthly budget:

```sql
INSERT INTO user_ai_quotas (user_id, rpm_limit, monthly_budget_usd)
VALUES ('alex@example.com', 20, 5.00)
ON CONFLICT (user_id) DO UPDATE
SET rpm_limit = EXCLUDED.rpm_limit,
    monthly_budget_usd = EXCLUDED.monthly_budget_usd;
```

Now add the reservation function. It does everything inside one transaction, so the count and budget checks can't interleave with another request for the same user.

```sql
CREATE OR REPLACE FUNCTION reserve_ai_request(
  p_user_id TEXT,
  p_now TIMESTAMPTZ DEFAULT now()
)
RETURNS TABLE (
  allowed BOOLEAN,
  reason TEXT,
  request_count INT,
  spent_usd NUMERIC,
  budget_usd NUMERIC
)
LANGUAGE plpgsql
AS $$
DECLARE
  v_rpm_limit INT;
  v_budget NUMERIC(10, 6);
  v_window_start TIMESTAMPTZ;
  v_request_count INT;
  v_spent NUMERIC;
BEGIN
  -- One lock per user for the life of this transaction. Concurrent requests for
  -- the same user wait here, so the count and budget checks can't race.
  PERFORM pg_advisory_xact_lock(hashtext(p_user_id));

  SELECT q.rpm_limit, q.monthly_budget_usd
  INTO v_rpm_limit, v_budget
  FROM user_ai_quotas q
  WHERE q.user_id = p_user_id;

  IF NOT FOUND THEN
    RETURN QUERY SELECT false, 'no_quota'::TEXT, 0, 0::NUMERIC, 0::NUMERIC;
    RETURN;
  END IF;

  SELECT COALESCE(SUM(l.cost_usd), 0)
  INTO v_spent
  FROM ai_usage_ledger l
  WHERE l.user_id = p_user_id
    AND l.created_at >= date_trunc('month', p_now);

  IF v_spent >= v_budget THEN
    RETURN QUERY SELECT false, 'budget_exceeded'::TEXT, 0, v_spent, v_budget;
    RETURN;
  END IF;

  v_window_start := date_trunc('minute', p_now);

  INSERT INTO ai_rate_limit_windows (user_id, window_start, request_count)
  VALUES (p_user_id, v_window_start, 1)
  ON CONFLICT (user_id, window_start)
  DO UPDATE SET request_count = ai_rate_limit_windows.request_count + 1
  RETURNING ai_rate_limit_windows.request_count INTO v_request_count;

  IF v_request_count > v_rpm_limit THEN
    -- Rejected requests don't count against the window.
    v_request_count := v_request_count - 1;
    UPDATE ai_rate_limit_windows
    SET request_count = v_request_count
    WHERE user_id = p_user_id AND window_start = v_window_start;

    RETURN QUERY SELECT false, 'rate_limited'::TEXT, v_request_count, v_spent, v_budget;
    RETURN;
  END IF;

  RETURN QUERY SELECT true, 'allowed'::TEXT, v_request_count, v_spent, v_budget;
END;
$$;
```

The pieces that matter:

- `pg_advisory_xact_lock(hashtext(p_user_id))` serializes reservations for one user. It doesn't lock rows, so requests for other users keep running. `hashtext` is a 32-bit hash, so two user IDs can collide and share a lock. A collision only makes unrelated requests wait; it never lets a user past a limit.
- `hashtext` is stable for a given Postgres major version but isn't guaranteed across versions. That's fine here, because the lock only has to agree within one database.
- The budget reads `ai_usage_ledger` from `date_trunc('month', p_now)`, so the budget resets on the first day of the month in UTC.
- A rejected request decrements the counter, so a blocked request doesn't use up the next slot in the window.
- `p_now` defaults to `now()`. The argument exists so you can backfill tests with fixed timestamps.

The lock covers the reservation only. Don't wrap the model call in the same transaction, or every request for a user waits for the previous model response to finish.

## Load live pricing from models.json

[`https://neon.com/models.json`](https://neon.com/models.json) is the machine-readable catalog. The top-level key is the provider (`neon`), mirroring the models.dev shape, and each model has a `cost` object with rates in USD per million tokens. The relevant part looks like this:

```json
{
  "neon": {
    "models": {
      "gpt-5-mini": {
        "id": "gpt-5-mini",
        "cost": { "input": 0.25, "output": 2, "cache_read": 0.025 }
      }
    }
  }
}
```

The fields you need:

| Field              | Meaning                                                          |
| ------------------ | ---------------------------------------------------------------- |
| `cost.input`       | USD per million input tokens                                     |
| `cost.output`      | USD per million output tokens, absent on embedding-only models   |
| `cost.cache_read`  | USD per million cached input tokens, when the model has it       |
| `cost.cache_write` | USD per million tokens written to the prompt cache, when present |

Price a request by scaling tokens to millions:

```ts
type ModelCost = { input: number; output: number; cache_read?: number };

function costUsd(
  inputTokens: number,
  outputTokens: number,
  cachedInputTokens: number,
  price: ModelCost,
): number {
  const cached = Math.min(cachedInputTokens, inputTokens);
  const cacheRate = price.cache_read ?? price.input;
  return (
    ((inputTokens - cached) * price.input + cached * cacheRate + outputTokens * price.output) /
    1_000_000
  );
}
```

`cache_read` is optional. The examples below fall back to the input rate when a model doesn't publish it, so a model without prompt caching still prices correctly. Some models also publish `cost.tiers` and `cost.context_over_200k` with higher rates once a request crosses a context size. This recipe uses the base rates, so a very long input can cost more than the ledger records. The `max_tokens` cap bounds the output, not the input.

Fetch the catalog once per process and cache it. The catalog changes when Neon adds models, so an hour is a good TTL:

```ts
type ModelCost = { input: number; output: number; cache_read?: number };

const PRICING_TTL_MS = 60 * 60 * 1000;
let cache: { fetchedAt: number; models: Record<string, ModelCost> } | null = null;

async function loadPricing(): Promise<Record<string, ModelCost>> {
  if (cache && Date.now() - cache.fetchedAt < PRICING_TTL_MS) return cache.models;

  const response = await fetch('https://neon.com/models.json');
  if (!response.ok) throw new Error(`models.json returned ${response.status}`);

  const body = (await response.json()) as {
    neon?: { models?: Record<string, { cost?: ModelCost }> };
  };

  const models: Record<string, ModelCost> = {};
  for (const [id, model] of Object.entries(body.neon?.models ?? {})) {
    const cost = model.cost;
    if (typeof cost?.input === 'number' && typeof cost.output === 'number') {
      models[id] = cost;
    }
  }
  if (Object.keys(models).length === 0) throw new Error('models.json had no priced models');

  cache = { fetchedAt: Date.now(), models };
  return models;
}
```

If a model is missing from the catalog, don't bill it at zero. Read an override from the environment, or fail the request before calling the gateway:

```ts
type ModelCost = { input: number; output: number; cache_read?: number };

function priceFor(models: Record<string, ModelCost>, modelId: string): ModelCost {
  const catalogPrice = models[modelId];
  if (catalogPrice) return catalogPrice;

  const input = Number(process.env.FALLBACK_INPUT_PER_M);
  const output = Number(process.env.FALLBACK_OUTPUT_PER_M);
  if (Number.isFinite(input) && Number.isFinite(output)) return { input, output };

  throw new Error(`No price for ${modelId}. Set FALLBACK_INPUT_PER_M and FALLBACK_OUTPUT_PER_M.`);
}
```

Keep the last good catalog in memory when a refresh fails. A stale price is better than an unpriced request, and the hourly TTL limits how long a stale rate can apply.

## Run a guarded request

Install the client for the examples you plan to run:

- AI SDK: `npm install ai @neon/ai-sdk-provider pg dotenv`
- OpenAI SDK: `npm install openai pg dotenv`
- Python: `pip install openai "psycopg[binary]" python-dotenv`

Each example reads `DATABASE_URL`, `NEON_AI_GATEWAY_BASE_URL`, and `NEON_AI_GATEWAY_TOKEN` from the environment. See [Get started](/docs/ai-gateway/get-started) for how to obtain the gateway values, and the [connection string docs](/docs/connect/connect-from-any-app) for `DATABASE_URL`.

<CodeTabs labels={["AI SDK", "TypeScript (OpenAI SDK)", "Python (OpenAI SDK)"]}>

```typescript shouldWrap
import 'dotenv/config';
import { neon } from '@neon/ai-sdk-provider';
import { generateText } from 'ai';
import { Pool } from 'pg';

const MODEL = 'gpt-5-mini';
const USER_ID = 'alex@example.com';
const MAX_OUTPUT_TOKENS = 512;
const PRICING_TTL_MS = 60 * 60 * 1000;

type ModelCost = { input: number; output: number; cache_read?: number };
type Reservation = {
  allowed: boolean;
  reason: string;
  request_count: number;
  spent_usd: string;
  budget_usd: string;
};

const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 5 });

let pricingCache: { fetchedAt: number; models: Record<string, ModelCost> } | null = null;

async function loadPricing(): Promise<Record<string, ModelCost>> {
  if (pricingCache && Date.now() - pricingCache.fetchedAt < PRICING_TTL_MS) {
    return pricingCache.models;
  }

  const response = await fetch('https://neon.com/models.json');
  if (!response.ok) throw new Error(`models.json returned ${response.status}`);

  const body = (await response.json()) as {
    neon?: { models?: Record<string, { cost?: ModelCost }> };
  };
  const models: Record<string, ModelCost> = {};

  for (const [id, model] of Object.entries(body.neon?.models ?? {})) {
    const cost = model.cost;
    if (typeof cost?.input === 'number' && typeof cost.output === 'number') {
      models[id] = cost;
    }
  }

  if (Object.keys(models).length === 0) throw new Error('models.json had no priced models');

  pricingCache = { fetchedAt: Date.now(), models };
  return models;
}

function priceFor(models: Record<string, ModelCost>, modelId: string): ModelCost {
  const catalogPrice = models[modelId];
  if (catalogPrice) return catalogPrice;

  const input = Number(process.env.FALLBACK_INPUT_PER_M);
  const output = Number(process.env.FALLBACK_OUTPUT_PER_M);
  if (Number.isFinite(input) && Number.isFinite(output)) return { input, output };

  throw new Error(`No price for ${modelId}. Set FALLBACK_INPUT_PER_M and FALLBACK_OUTPUT_PER_M.`);
}

function costUsd(
  price: ModelCost,
  inputTokens: number,
  outputTokens: number,
  cachedInputTokens = 0,
): number {
  const cached = Math.min(cachedInputTokens, inputTokens);
  const cacheRate = price.cache_read ?? price.input;
  return (
    ((inputTokens - cached) * price.input + cached * cacheRate + outputTokens * price.output) /
    1_000_000
  );
}

async function main() {
  const { rows } = await pool.query<Reservation>('SELECT * FROM reserve_ai_request($1)', [
    USER_ID,
  ]);
  const reservation = rows[0];

  if (!reservation.allowed) {
    console.error(`Blocked ${USER_ID}: ${reservation.reason}`);
    process.exitCode = 1;
    return;
  }

  const price = priceFor(await loadPricing(), MODEL);

  const { text, usage } = await generateText({
    model: neon(MODEL),
    prompt: 'In two sentences, explain what a database branch is.',
    maxOutputTokens: MAX_OUTPUT_TOKENS,
  });

  const inputTokens = usage.inputTokens ?? 0;
  const outputTokens = usage.outputTokens ?? 0;
  const cost = costUsd(
    price,
    inputTokens,
    outputTokens,
    usage.inputTokenDetails.cacheReadTokens ?? 0,
  );

  await pool.query(
    `INSERT INTO ai_usage_ledger (user_id, model, input_tokens, output_tokens, cost_usd)
     VALUES ($1, $2, $3, $4, $5)`,
    [USER_ID, MODEL, inputTokens, outputTokens, cost],
  );

  console.log(text);
  console.log({
    user: USER_ID,
    inputTokens,
    outputTokens,
    costUsd: cost,
    spentBeforeUsd: Number(reservation.spent_usd),
    budgetUsd: Number(reservation.budget_usd),
  });
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
```

```typescript shouldWrap
import 'dotenv/config';
import OpenAI from 'openai';
import { Pool } from 'pg';

const MODEL = 'gpt-5-mini';
const USER_ID = 'alex@example.com';
const MAX_OUTPUT_TOKENS = 512;
const PRICING_TTL_MS = 60 * 60 * 1000;

type ModelCost = { input: number; output: number; cache_read?: number };
type Reservation = {
  allowed: boolean;
  reason: string;
  request_count: number;
  spent_usd: string;
  budget_usd: string;
};

const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 5 });
const client = new OpenAI({
  apiKey: process.env.NEON_AI_GATEWAY_TOKEN,
  baseURL: `${process.env.NEON_AI_GATEWAY_BASE_URL}/v1`,
});

let pricingCache: { fetchedAt: number; models: Record<string, ModelCost> } | null = null;

async function loadPricing(): Promise<Record<string, ModelCost>> {
  if (pricingCache && Date.now() - pricingCache.fetchedAt < PRICING_TTL_MS) {
    return pricingCache.models;
  }

  const response = await fetch('https://neon.com/models.json');
  if (!response.ok) throw new Error(`models.json returned ${response.status}`);

  const body = (await response.json()) as {
    neon?: { models?: Record<string, { cost?: ModelCost }> };
  };
  const models: Record<string, ModelCost> = {};

  for (const [id, model] of Object.entries(body.neon?.models ?? {})) {
    const cost = model.cost;
    if (typeof cost?.input === 'number' && typeof cost.output === 'number') {
      models[id] = cost;
    }
  }

  if (Object.keys(models).length === 0) throw new Error('models.json had no priced models');

  pricingCache = { fetchedAt: Date.now(), models };
  return models;
}

function priceFor(models: Record<string, ModelCost>, modelId: string): ModelCost {
  const catalogPrice = models[modelId];
  if (catalogPrice) return catalogPrice;

  const input = Number(process.env.FALLBACK_INPUT_PER_M);
  const output = Number(process.env.FALLBACK_OUTPUT_PER_M);
  if (Number.isFinite(input) && Number.isFinite(output)) return { input, output };

  throw new Error(`No price for ${modelId}. Set FALLBACK_INPUT_PER_M and FALLBACK_OUTPUT_PER_M.`);
}

function costUsd(
  price: ModelCost,
  inputTokens: number,
  outputTokens: number,
  cachedInputTokens = 0,
): number {
  const cached = Math.min(cachedInputTokens, inputTokens);
  const cacheRate = price.cache_read ?? price.input;
  return (
    ((inputTokens - cached) * price.input + cached * cacheRate + outputTokens * price.output) /
    1_000_000
  );
}

async function main() {
  const { rows } = await pool.query<Reservation>('SELECT * FROM reserve_ai_request($1)', [
    USER_ID,
  ]);
  const reservation = rows[0];

  if (!reservation.allowed) {
    console.error(`Blocked ${USER_ID}: ${reservation.reason}`);
    process.exitCode = 1;
    return;
  }

  const price = priceFor(await loadPricing(), MODEL);

  const response = await client.chat.completions.create({
    model: MODEL,
    messages: [{ role: 'user', content: 'In two sentences, explain what a database branch is.' }],
    max_tokens: MAX_OUTPUT_TOKENS,
  });

  const inputTokens = response.usage?.prompt_tokens ?? 0;
  const outputTokens = response.usage?.completion_tokens ?? 0;
  const cachedInputTokens = response.usage?.prompt_tokens_details?.cached_tokens ?? 0;
  const cost = costUsd(price, inputTokens, outputTokens, cachedInputTokens);

  await pool.query(
    `INSERT INTO ai_usage_ledger (user_id, model, input_tokens, output_tokens, cost_usd)
     VALUES ($1, $2, $3, $4, $5)`,
    [USER_ID, MODEL, inputTokens, outputTokens, cost],
  );

  console.log(response.choices[0]?.message?.content ?? '');
  console.log({
    user: USER_ID,
    inputTokens,
    outputTokens,
    costUsd: cost,
    spentBeforeUsd: Number(reservation.spent_usd),
    budgetUsd: Number(reservation.budget_usd),
  });
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
```

```python shouldWrap
import json
import os
import time
import urllib.request

import psycopg
from dotenv import load_dotenv
from openai import OpenAI

load_dotenv()

MODEL = "gpt-5-mini"
USER_ID = "alex@example.com"
MAX_OUTPUT_TOKENS = 512
PRICING_TTL_SECONDS = 60 * 60

pricing_cache = {"fetched_at": 0.0, "models": {}}


def load_pricing():
    if pricing_cache["models"] and time.time() - pricing_cache["fetched_at"] < PRICING_TTL_SECONDS:
        return pricing_cache["models"]

    with urllib.request.urlopen("https://neon.com/models.json", timeout=10) as response:
        body = json.load(response)

    models = {}
    for model_id, model in body.get("neon", {}).get("models", {}).items():
        cost = model.get("cost") or {}
        if isinstance(cost.get("input"), (int, float)) and isinstance(
            cost.get("output"), (int, float)
        ):
            models[model_id] = cost

    if not models:
        raise RuntimeError("models.json had no priced models")

    pricing_cache.update(fetched_at=time.time(), models=models)
    return models


def price_for(models, model_id):
    if model_id in models:
        return models[model_id]

    fallback_input = os.environ.get("FALLBACK_INPUT_PER_M")
    fallback_output = os.environ.get("FALLBACK_OUTPUT_PER_M")
    if fallback_input and fallback_output:
        return {"input": float(fallback_input), "output": float(fallback_output)}

    raise RuntimeError(
        f"No price for {model_id}. Set FALLBACK_INPUT_PER_M and FALLBACK_OUTPUT_PER_M."
    )


def cost_usd(price, input_tokens, output_tokens, cached_input_tokens=0):
    cached = min(cached_input_tokens, input_tokens)
    cache_rate = price.get("cache_read", price["input"])
    return (
        (input_tokens - cached) * price["input"]
        + cached * cache_rate
        + output_tokens * price["output"]
    ) / 1_000_000


client = OpenAI(
    api_key=os.environ["NEON_AI_GATEWAY_TOKEN"],
    base_url=f"{os.environ['NEON_AI_GATEWAY_BASE_URL']}/v1",
)

with psycopg.connect(os.environ["DATABASE_URL"]) as conn:
    allowed, reason, request_count, spent_usd, budget_usd = conn.execute(
        "SELECT allowed, reason, request_count, spent_usd, budget_usd"
        " FROM reserve_ai_request(%s)",
        (USER_ID,),
    ).fetchone()

if not allowed:
    raise SystemExit(f"Blocked {USER_ID}: {reason}")

price = price_for(load_pricing(), MODEL)

response = client.chat.completions.create(
    model=MODEL,
    messages=[
        {"role": "user", "content": "In two sentences, explain what a database branch is."}
    ],
    max_tokens=MAX_OUTPUT_TOKENS,
)

input_tokens = response.usage.prompt_tokens or 0
output_tokens = response.usage.completion_tokens or 0
details = response.usage.prompt_tokens_details
cached_input_tokens = details.cached_tokens if details else 0
cost = cost_usd(price, input_tokens, output_tokens, cached_input_tokens)

with psycopg.connect(os.environ["DATABASE_URL"]) as conn:
    conn.execute(
        """
        INSERT INTO ai_usage_ledger (user_id, model, input_tokens, output_tokens, cost_usd)
        VALUES (%s, %s, %s, %s, %s)
        """,
        (USER_ID, MODEL, input_tokens, output_tokens, cost),
    )

print(response.choices[0].message.content)
print(
    f"user={USER_ID} input_tokens={input_tokens} output_tokens={output_tokens}"
    f" cost_usd={cost:.8f} spent_before_usd={spent_usd} budget_usd={budget_usd}"
)
```

</CodeTabs>

The reservation returns `reason` as one of `allowed`, `rate_limited`, `budget_exceeded`, or `no_quota`. In an HTTP handler, map `rate_limited` to `429 Too Many Requests` with a `Retry-After` header for the next minute, and `budget_exceeded` to `402 Payment Required` or `429`. Log the reason and the user ID so you can tell a limit that needs raising from a user who needs a plan upgrade.

A blocked request stops before the gateway call, so it costs nothing and doesn't write a ledger row. A request that fails after the reservation still uses an RPM slot. That's deliberate: a client retrying a broken request shouldn't get unlimited attempts. If you'd rather remove the slot, delete or decrement the `ai_rate_limit_windows` row in a `catch` block.

## Report usage

These queries read the ledger directly, so they're fast enough to run on a dashboard interval. All three run against the tables above.

Top users by spend this month:

```sql
SELECT
  user_id,
  COUNT(*) AS requests,
  SUM(input_tokens) AS input_tokens,
  SUM(output_tokens) AS output_tokens,
  ROUND(SUM(cost_usd), 4) AS spend_usd
FROM ai_usage_ledger
WHERE created_at >= date_trunc('month', now())
GROUP BY user_id
ORDER BY spend_usd DESC
LIMIT 10;
```

Daily cost by model over the last 30 days:

```sql
SELECT
  created_at::date AS day,
  model,
  COUNT(*) AS requests,
  ROUND(SUM(cost_usd), 4) AS spend_usd
FROM ai_usage_ledger
WHERE created_at >= now() - INTERVAL '30 days'
GROUP BY day, model
ORDER BY day DESC, spend_usd DESC;
```

Users at or above 80% of their monthly budget:

```sql
WITH monthly_spend AS (
  SELECT user_id, SUM(cost_usd) AS spend_usd
  FROM ai_usage_ledger
  WHERE created_at >= date_trunc('month', now())
  GROUP BY user_id
)
SELECT
  q.user_id,
  q.monthly_budget_usd,
  ROUND(s.spend_usd, 4) AS spend_usd,
  ROUND(100 * s.spend_usd / q.monthly_budget_usd, 1) AS pct_used
FROM user_ai_quotas q
JOIN monthly_spend s USING (user_id)
WHERE q.monthly_budget_usd > 0
  AND s.spend_usd >= q.monthly_budget_usd * 0.8
ORDER BY pct_used DESC;
```

Run the 80% query on a schedule and send a warning before the hard limit blocks someone. A warning at 80% leaves room to raise the budget or tell the user before requests start failing.

## Production notes

### Pre-check and post-billing overshoot

The reservation compares recorded spend to the budget before the call. The call's own cost lands after it, so a request that starts under the budget can finish slightly over it. A user at $4.99 of a $5.00 budget can spend $0.02 on one response and end at $5.01, or more on an expensive model. This is the same behavior as the prepaid credit balance, which can go below the $2 minimum before new requests are blocked ([prepaid credits](/docs/ai-gateway/prepaid-credits#how-credits-and-pricing-work)).

Cap output tokens per tier, and shrink the cap as the remaining budget shrinks:

```ts
const remainingUsd = Number(reservation.budget_usd) - Number(reservation.spent_usd);
const affordable = Math.floor((remainingUsd / price.output) * 1_000_000);
const maxOutputTokens = Math.min(TIER_CAP, affordable);

if (maxOutputTokens < 64) {
  // Treat as budget_exceeded instead of sending a request that can't finish.
}
```

`TIER_CAP` is your per-plan ceiling, for example 512 for a free tier and 4,096 for a paid one. Without a cap, one long answer can spend more than the remaining budget.

### Streaming

With `streamText`, record the cost in the `onFinish` callback, where `usage` holds the final counts. Recording when the stream opens would undercount the output.

### Crash between the call and the ledger write

The model has been billed, but the ledger row is missing. For spend you can't lose, insert a pending row before the call with zero tokens, then update it with the measured values and cost after. Give the row a request ID and make the update idempotent so a retry doesn't double-charge.

### Account spend outside the guard

The ledger only covers traffic that goes through this guard. Another service or a developer laptop using the same gateway credential still spends from the same prepaid balance, and your per-user budgets won't see it. Keep the account-level limits in place as the outer boundary. See [Rate limits](/docs/ai-gateway/models#rate-limits).

### Prune old windows

`ai_rate_limit_windows` only needs the current minute and a short history for debugging. Delete the rest on a schedule:

```sql
DELETE FROM ai_rate_limit_windows
WHERE window_start < now() - INTERVAL '1 day';
```

A [scheduled Function Trigger](/docs/compute/functions/triggers/schedule) is one place to run it. Deleting rows older than a day never touches the window a live request is using.

### Plan for ledger growth

`ai_usage_ledger` grows with every request. Aggregate it into monthly totals and archive rows older than your retention window, or partition the table by month. Reporting queries only read the current month, so the old rows cost you storage, not query time.

### Cache the catalog

The TTL cache above keeps `models.json` out of the request path. Without it, every inference pays for an HTTPS round trip to fetch a catalog that changes a few times a month.

### Time zone

Month and minute boundaries use UTC, which is the Neon default. If your billing period starts on another day, store a `period_start` in `user_ai_quotas` and compare against that instead of `date_trunc('month', p_now)`.

## Next steps

- [AI Gateway recipes](/docs/ai-gateway/recipes): more end-to-end patterns
- [AI Gateway prepaid credits](/docs/ai-gateway/prepaid-credits): balances, top-ups, and the daily cap
- [Rate limits](/docs/ai-gateway/models#rate-limits): account TPM limits and the `429` response
- [Build an LLM proxy with Neon Functions](/guides/llm-proxy-neon-functions): the same guard behind Managed Better Auth and Hono
- [Rate limiting in Postgres](/guides/rate-limiting): advisory locks and counters from first principles

<NeedHelp/>
