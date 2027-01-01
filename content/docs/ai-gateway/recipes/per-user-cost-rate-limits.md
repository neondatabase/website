---
title: Per-user cost and rate limits
subtitle: Add per-user RPM limits, monthly USD budgets, and a cost ledger to Neon AI Gateway
summary: >-
  Add per-user RPM limits, monthly USD budgets, and a cost ledger to Neon AI
  Gateway with Postgres advisory locks, model pricing from
  neon.com/models.json, and the AI SDK.
enableTableOfContents: true
updatedOn: '2026-12-22T17:34:29.810Z'
---

Neon AI Gateway enforces usage limits per account: tokens-per-minute limits per model and across all models, and a daily spend limit. For unverified accounts, that's 200,000 tokens per minute per model, 400,000 across all models, and $20 per day. See [Rate limits](/docs/ai-gateway/models#rate-limits). These limits are shared across the entire account, so every service or script using the same gateway token draws from the same prepaid balance. As a result, a single user or script can consume the entire allowance, leaving other users blocked.

This recipe introduces a per-user usage and budget enforcement layer backed by Neon Postgres. It provides configurable requests-per-minute (RPM) limits, monthly spending budgets in USD, and an append-only usage ledger. Before each request, the system reserves capacity under a per-user advisory lock to prevent concurrent requests from exceeding configured limits. It then calls the gateway, calculates the actual request cost based on the model's published rates, and records the result in the ledger. The ledger can be queried to report top users, daily spend by model, and users approaching their monthly budget.

<Admonition type="note" title="Starter template">
This recipe is a quickstart pattern meant for adaptation, not a drop-in production service. It runs as a standalone script without authentication, HTTP error handling, streaming support, or rolling rate-limit windows. Review [Production notes](#production-notes) before deploying it to production.
</Admonition>

## Setup

Install the AI SDK, the Neon provider, and `pg`:

```bash
npm install ai@7 @neon/ai-sdk-provider pg
npm install -D @types/pg
```

Then set these environment variables. See [Get started](/docs/ai-gateway/get-started) for the gateway values and [Connect from any app](/docs/connect/connect-from-any-app) for `DATABASE_URL`.

```bash
NEON_AI_GATEWAY_TOKEN=nt_live_...
NEON_AI_GATEWAY_BASE_URL=https://br-winter-pond-aptw82ef-api.ai.c-2.us-east-2.aws.neon.tech
DATABASE_URL=postgresql://alex:AbC123dEf@ep-cool-darkness-123456.us-east-2.aws.neon.tech/dbname?sslmode=require&channel_binding=require
```

## Create the quota tables

You'll create four tables: `user_ai_quotas` for each user's limits, `ai_rate_limit_windows` for per-minute request counts, `ai_model_pricing` for model token rates, and `ai_usage_ledger` for the cost of completed requests.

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

CREATE TABLE ai_model_pricing (
  model TEXT PRIMARY KEY,
  input_per_m NUMERIC(12, 8) NOT NULL,
  output_per_m NUMERIC(12, 8) NOT NULL,
  cache_read_per_m NUMERIC(12, 8),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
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
    AND l.created_at >= date_trunc('month', now(), 'UTC');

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

Here's how the lock and rate-limit windows work:

- **Per-user locking:** `pg_advisory_xact_lock(hashtext(p_user_id))` queues concurrent reservations for the same user without blocking anyone else.
- **Monthly UTC reset:** The budget check sums `ai_usage_ledger` from `date_trunc('month', now(), 'UTC')`, so your users' monthly budgets reset on the first of each month in UTC.
- **No penalty for blocked requests:** When a request is rejected, the function decrements the counter so a blocked attempt doesn't use up a slot in the current minute.

## Sync model pricing

You can pull per-model token rates (in USD per million tokens) from [`https://neon.com/models.json`](https://neon.com/models.json) under `neon.models.<id>.cost` (`input`, `output`, and optional `cache_read`). Run this script once to populate `ai_model_pricing`, then schedule it daily at midnight (using cron or a [scheduled Function Trigger](/docs/compute/functions/triggers/schedule)) so your local pricing stays current:

```typescript shouldWrap
import { Pool } from 'pg';

type ModelCost = { input: number; output: number; cache_read?: number };

const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 2 });

async function main() {
  const response = await fetch('https://neon.com/models.json');
  if (!response.ok) throw new Error(`models.json returned ${response.status}`);

  const body = (await response.json()) as {
    neon?: { models?: Record<string, { cost?: ModelCost }> };
  };

  for (const [id, model] of Object.entries(body.neon?.models ?? {})) {
    const cost = model.cost;
    if (typeof cost?.input !== 'number' || typeof cost.output !== 'number') continue;

    await pool.query(
      `INSERT INTO ai_model_pricing (model, input_per_m, output_per_m, cache_read_per_m, updated_at)
       VALUES ($1, $2, $3, $4, now())
       ON CONFLICT (model) DO UPDATE
       SET input_per_m = EXCLUDED.input_per_m,
           output_per_m = EXCLUDED.output_per_m,
           cache_read_per_m = EXCLUDED.cache_read_per_m,
           updated_at = now()`,
      [id, cost.input, cost.output, cost.cache_read ?? null],
    );
  }
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
```

## Run a guarded request

For each request, you'll load the model's rates from `ai_model_pricing`, reserve a slot with `reserve_ai_request`, call the gateway, and write the measured cost to `ai_usage_ledger`:

```typescript shouldWrap
import { neon } from '@neon/ai-sdk-provider';
import { generateText } from 'ai';
import { Pool } from 'pg';

const MODEL = 'gpt-6-luna';
const USER_ID = 'alex@example.com';

type ModelPricing = {
  input_per_m: string;
  output_per_m: string;
  cache_read_per_m: string | null;
};

type Reservation = {
  allowed: boolean;
  reason: string;
  request_count: number;
  spent_usd: string;
  budget_usd: string;
};

const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 5 });

function costUsd(
  price: ModelPricing,
  inputTokens: number,
  outputTokens: number,
  cachedInputTokens = 0,
): number {
  const inputRate = Number(price.input_per_m);
  const outputRate = Number(price.output_per_m);
  const cacheRate = price.cache_read_per_m !== null ? Number(price.cache_read_per_m) : inputRate;
  const cached = Math.min(cachedInputTokens, inputTokens);

  return (
    ((inputTokens - cached) * inputRate + cached * cacheRate + outputTokens * outputRate) /
    1_000_000
  );
}

async function main() {
  const { rows: priceRows } = await pool.query<ModelPricing>(
    'SELECT input_per_m, output_per_m, cache_read_per_m FROM ai_model_pricing WHERE model = $1',
    [MODEL],
  );
  const price = priceRows[0];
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
    prompt: 'In two sentences, explain why the sky is blue.',
    maxOutputTokens: 512,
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

Here's what happens on each request:

- **Cost calculation:** `costUsd` converts the per-million rates from `ai_model_pricing` into USD using `usage.inputTokens`, `usage.outputTokens`, and `usage.inputTokenDetails?.cacheReadTokens`. Cached input tokens use `cache_read_per_m` when the model defines one, or `input_per_m` otherwise.
- **HTTP status mapping:** When `allowed` is `false`, `reserve_ai_request` sets `reason` to `rate_limited`, `budget_exceeded`, or `no_quota`. In an HTTP handler, map `rate_limited` to `429 Too Many Requests` with a `Retry-After` header for the next minute, and `budget_exceeded` to `402 Payment Required` or `429`.
- **Blocked vs. failed calls:** A blocked request stops before calling the gateway, so it costs nothing and writes no ledger row. If the gateway call fails after reservation, the request keeps its RPM slot so a client retrying a broken request can't bypass your rate limit.

## Report usage

You can query `ai_usage_ledger` directly for billing dashboards and alerts. All three queries below use the `(user_id, created_at)` index.

Top users by spend this month:

```sql
SELECT
  user_id,
  COUNT(*) AS requests,
  SUM(input_tokens) AS input_tokens,
  SUM(output_tokens) AS output_tokens,
  ROUND(SUM(cost_usd), 4) AS spend_usd
FROM ai_usage_ledger
WHERE created_at >= date_trunc('month', now(), 'UTC')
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
  WHERE created_at >= date_trunc('month', now(), 'UTC')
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

- **Budget overshoot on the last request:** Because actual cost lands after inference, a user at $4.99 of a $5.00 budget can finish slightly over the cap. Keep `maxOutputTokens` bounded per request if you want to limit how far a single call can overshoot.
- **Fixed windows allow bursts between minutes:** Because `ai_rate_limit_windows` resets on the clock minute, a user can hit `rpm_limit` right before `:00` and again right after, sending up to 2x the limit within seconds. For a strict rolling limit, update `reserve_ai_request` to log a timestamped row per request and count rows from the last 60 seconds (`created_at >= now() - interval '1 minute'`), or switch to a token bucket.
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
