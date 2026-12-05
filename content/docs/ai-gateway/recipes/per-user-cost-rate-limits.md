---
title: Per-user cost and rate limits
subtitle: Enforce request and USD budget limits for each user before inference, then record what the request cost
summary: >-
  Add per-user RPM limits, monthly USD budgets, and a cost ledger to Neon AI
  Gateway with Postgres advisory locks, live model pricing from
  neon.com/models.json, and the AI SDK.
enableTableOfContents: true
updatedOn: '2026-12-04T18:06:21.938Z'
---

Neon AI Gateway enforces limits per account: 200,000 input tokens per minute, 200,000 output tokens per minute, and a $20 per day spend cap by default. Both TPM values are soft limits you can ask to raise, and the daily cap can vary by account. Those limits stop a runaway integration from draining your prepaid credits, but they can't tell your users apart, so one busy user can exhaust the account cap for everyone else.

This recipe adds a per-user layer in Neon Postgres: a requests-per-minute limit, a monthly USD budget, and an append-only usage ledger. Each request follows three steps:

1. **Reserve.** A Postgres function takes a per-user advisory lock, checks the current minute's request count and the month's recorded spend, and allows or blocks the request. The lock releases when the statement commits, before you call the model.
2. **Call the gateway.** Send the request with an output token cap so one response can't spend an unbounded amount of the remaining budget.
3. **Record.** Price the response from its token counts using live rates from [`neon.com/models.json`](https://neon.com/models.json) and insert a row into the ledger.

The code example uses the [AI SDK](https://ai-sdk.dev/) and [`@neon/ai-sdk-provider`](https://www.npmjs.com/package/@neon/ai-sdk-provider), though the Postgres schema and pricing flow work with any server and SDK.

<Callout title="Looking for a full end-to-end proxy?">
This recipe focuses on per-user quota checks, live model pricing, and a USD cost ledger. To deploy a complete proxy backend on [Neon Functions](/docs/compute/functions/overview) with Managed Better Auth JWT verification, Hono routes, Postgres or Redis rate limiting, and a streaming React frontend, see [Build an LLM proxy with Neon Functions, Neon AI Gateway, and Managed Better Auth](/guides/llm-proxy-neon-functions).
</Callout>

## Setup

Install the AI SDK, the Neon provider, and `pg`:

```bash
npm install ai@7 @neon/ai-sdk-provider pg
```

Then set these environment variables. See [Get started](/docs/ai-gateway/get-started) for the gateway values and [Connect from any app](/docs/connect/connect-from-any-app) for `DATABASE_URL`.

```bash
NEON_AI_GATEWAY_TOKEN=nt_live_...
NEON_AI_GATEWAY_BASE_URL=https://br-winter-pond-aptw82ef-api.ai.c-2.us-east-2.aws.neon.tech
DATABASE_URL=postgresql://alex:AbC123dEf@ep-cool-darkness-123456.us-east-2.aws.neon.tech/dbname?sslmode=require&channel_binding=require
```

## Create the quota tables

Three tables hold the state: `user_ai_quotas` stores each user's limits, `ai_rate_limit_windows` tracks requests per user per minute, and `ai_usage_ledger` records the cost of every completed request.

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

Seed a row for a test user with 20 requests per minute and a $5.00 monthly budget:

```sql
INSERT INTO user_ai_quotas (user_id, rpm_limit, monthly_budget_usd)
VALUES ('alex@example.com', 20, 5.00)
ON CONFLICT (user_id) DO UPDATE
SET rpm_limit = EXCLUDED.rpm_limit,
    monthly_budget_usd = EXCLUDED.monthly_budget_usd;
```

Next, create `reserve_ai_request`. It runs both checks inside a single transaction so concurrent requests for the same user can't race past either limit:

```sql
CREATE OR REPLACE FUNCTION reserve_ai_request(p_user_id TEXT)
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
  -- Serialize reservations per user for this transaction so count and budget
  -- checks can't race across concurrent requests.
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
    AND l.created_at >= date_trunc('month', now());

  IF v_spent >= v_budget THEN
    RETURN QUERY SELECT false, 'budget_exceeded'::TEXT, 0, v_spent, v_budget;
    RETURN;
  END IF;

  v_window_start := date_trunc('minute', now());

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

How the lock and windows behave:

- `pg_advisory_xact_lock(hashtext(p_user_id))` serializes reservations for one user without blocking requests for other users. Don't wrap the model call in the same transaction, or every request for a user waits for the previous response to finish.
- The budget reads `ai_usage_ledger` from `date_trunc('month', now())`, so monthly budgets reset on the first day of the month in UTC.
- A rejected request decrements the counter so a blocked attempt doesn't consume a slot in the current minute.

## Run a guarded request

[`https://neon.com/models.json`](https://neon.com/models.json) publishes per-model rates in USD per million tokens under `neon.models.<id>.cost` (`input`, `output`, and optional `cache_read`). The script below caches the catalog in memory for an hour, keeps the last good copy if a refresh fails, reserves a slot in Postgres, calls the gateway, and records the measured cost.

```typescript shouldWrap
import { neon } from '@neon/ai-sdk-provider';
import { generateText } from 'ai';
import { Pool } from 'pg';

const MODEL = 'gpt-6-luna';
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

  try {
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
  } catch (error) {
    if (pricingCache) return pricingCache.models;
    throw error;
  }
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
  const models = await loadPricing();
  const price = models[MODEL];
  if (!price) throw new Error(`No pricing found for ${MODEL}`);

  const { rows } = await pool.query<Reservation>('SELECT * FROM reserve_ai_request($1)', [
    USER_ID,
  ]);
  const reservation = rows[0];

  if (!reservation.allowed) {
    console.error(`Blocked ${USER_ID}: ${reservation.reason}`);
    process.exitCode = 1;
    return;
  }

  const { text, usage } = await generateText({
    model: neon(MODEL),
    prompt: 'In two sentences, explain what a database branch is.',
    maxOutputTokens: MAX_OUTPUT_TOKENS,
  });

  const inputTokens = usage.inputTokens ?? 0;
  const outputTokens = usage.outputTokens ?? 0;
  const cachedInputTokens = usage.inputTokenDetails?.cacheReadTokens ?? 0;
  const cost = costUsd(price, inputTokens, outputTokens, cachedInputTokens);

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

`reserve_ai_request` returns `reason` as `allowed`, `rate_limited`, `budget_exceeded`, or `no_quota`. In an HTTP handler, map `rate_limited` to `429 Too Many Requests` with a `Retry-After` header for the next minute, and `budget_exceeded` to `402 Payment Required` or `429`.

A blocked request stops before the gateway call, so it costs nothing and writes no ledger row. A request that fails after reservation still keeps its RPM slot so a client retrying a broken request doesn't get unlimited attempts.

## Report usage

These queries read `ai_usage_ledger` directly using the `(user_id, created_at)` index.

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

Users at or above 80% of their monthly budget (run on a schedule to warn users before requests start failing):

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

## Production notes

- **Budget overshoot on the last request:** Because actual cost lands after inference, a user at $4.99 of a $5.00 budget can finish slightly over the cap (the same behavior as [prepaid credits](/docs/ai-gateway/prepaid-credits#how-credits-and-pricing-work)). Bound the overshoot by shrinking `maxOutputTokens` to what the remaining budget can afford (`Math.min(tierCap, Math.floor((remainingUsd / price.output) * 1_000_000))`), and reject requests when the remaining allowance drops below a minimum like 64 tokens.
- **Streaming:** With `streamText`, insert the `ai_usage_ledger` row inside the `onFinish` callback where `usage` has the final token counts.
- **Crashes between call and ledger write:** For strict accounting, insert a pending row with a request ID before calling the gateway, then update it idempotently with the final token counts and cost afterward.
- **Long-context pricing:** Some models publish higher tiered rates (`cost.tiers`, `cost.context_over_200k`) in `models.json` beyond a context threshold. Account for those fields if your app sends very long inputs.
- **Prune old windows and archive the ledger:** Delete `ai_rate_limit_windows` rows older than a day on a schedule (for example with a [scheduled Function Trigger](/docs/compute/functions/triggers/schedule)), and partition or archive `ai_usage_ledger` by month as volume grows.
- **Traffic outside the guard:** Any service or local script using the same gateway token spends from the same prepaid balance without updating this ledger. Keep account-level [rate limits](/docs/ai-gateway/models#rate-limits) in place as the outer boundary.

## Next steps

- [Build an LLM proxy with Neon Functions, Neon AI Gateway, and Managed Better Auth](/guides/llm-proxy-neon-functions): deploy an authenticated Hono proxy with per-user rate limiting and a streaming React UI
- [Model fallback on 429 and 503](/docs/ai-gateway/recipes/model-fallback): handle upstream rate limits and provider outages on guarded requests
- [AI Gateway authentication](/docs/ai-gateway/authentication): credential scopes, branch binding, and key rotation
- [Rate limiting in Postgres](/guides/rate-limiting): advisory locks and counters from first principles

<NeedHelp/>
