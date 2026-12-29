---
title: Set spend limits per key, user, and team for Neon AI Gateway
subtitle: Add budgets with daily, weekly, monthly, and lifetime periods to a Neon AI Gateway proxy on Neon Functions, with holds, spend, and alerts in Neon Postgres.
author: rishi-raj-jain
enableTableOfContents: true
excludeFromBlog: true
createdAt: '2026-12-19T10:00:00.000Z'
updatedOn: '2026-12-29T11:26:29.276Z'
---

To give each proxy key, user, and team its own budget on [Neon AI Gateway](/docs/ai-gateway/overview), add the spend limits module to the [AI Gateway proxy](/guides/ai-gateway-proxy-neon-functions) on Neon Functions. You keep the budgets in Neon Postgres, on top of your account's [usage limits](/docs/ai-gateway/models#rate-limits). Before the proxy forwards a request, it sets aside the most that request could cost, much like a card pre-authorization. If a budget can't cover it, the caller gets a `402` and the request never reaches the gateway.

In this guide, you'll deploy the example proxy, set budgets for each scope and period, read what's left from the response headers, send alerts to a webhook, and report spend with SQL.

## Demo

Here's the module running on a deployed proxy. The first tab uses Claude Code 2.1.358.

<Tabs labels={["Claude Code", "Parallel requests", "Spend report", "Alerts"]}>

<TabItem>

**Claude Code** stops mid-session with the proxy's `402` once the developer's daily budget runs out.

![Claude Code edits primes.mjs, then shows API Error 402 with the daily budget for key dana-claude used up](https://cdn.neonapi.io/public/guides/ai-gateway-proxy-spend-limits/ai-gateway-proxy-spend-limits-claude-code.png)

</TabItem>

<TabItem>

**Parallel requests** sends ten requests at once against a $0.02 daily budget. Only the ones whose holds fit get through, and the key's spend afterward is far below what they held.

![Ten parallel curl requests print 402 or 200 with x-budget-remaining, then the budget status shows the spend after settlement](https://cdn.neonapi.io/public/guides/ai-gateway-proxy-spend-limits/ai-gateway-proxy-spend-limits-parallel.png)

</TabItem>

<TabItem>

**Spend report** shows spend by key and by model, read from the `spend_ledger` table with `neon psql`.

![neon psql output of spend by key with requests, blocked requests, and spend, and spend by model and day](https://cdn.neonapi.io/public/guides/ai-gateway-proxy-spend-limits/ai-gateway-proxy-spend-limits-report.png)

</TabItem>

<TabItem>

**Alerts** shows a soft team budget crossing 50, 80, and 100 percent, with the status of each webhook delivery.

![neon psql output of budget_alerts rows at 50, 80, and 100 percent with webhook_status 200](https://cdn.neonapi.io/public/guides/ai-gateway-proxy-spend-limits/ai-gateway-proxy-spend-limits-alerts.png)

</TabItem>

</Tabs>

## Understand how the proxy enforces budgets

Every request goes through two steps. Before the proxy forwards it, the module finds each budget that applies to the caller: the one for their key, their user, their team, and the whole deployment. It estimates the most the request could cost from the size of its body and its output token limit, and records that amount as a hold in the `spend_ledger` table. If a hard budget can't fit the hold, the request stops there with a `402`.

After the response ends, the module replaces the hold with what the request actually cost, using the usage the gateway reported. That's also when it checks alert thresholds and posts new alerts to your webhook.

Requests often arrive at the same moment, so both steps run under a Postgres advisory lock for each budget. Two parallel requests can't both claim the last few cents, and requests that finish together still trigger every threshold they cross.

<InlineSvg src="/docs/guides/ai-gateway-proxy-spend-limits/ai-gateway-proxy-spend-limits-flow.svg" title="Callers such as Claude Code, SDKs, and curl send requests with a proxy key to the proxy on a Neon Function. The spend limits module reads the caller's budgets and model prices from Postgres and records a hold in spend_ledger, returning 402 when a hard budget has no room. Allowed requests go to Neon AI Gateway paths such as /v1/chat/completions, /openai/v1/responses, /anthropic/v1/messages, and /gemini/v1beta with x-budget headers on the reply. After the response, the module settles the hold with the measured cost, writes budget_alerts rows, and posts signed alerts to a webhook." />

## Prerequisites

- A Neon account with AI Gateway [prepaid credits](/docs/ai-gateway/prepaid-credits)
- The Neon CLI (`npm i -g neon@latest`) and Node.js 24
- `jq` and `openssl` for the shell examples

The example repository already includes the [AI Gateway proxy](/guides/ai-gateway-proxy-neon-functions), so there's nothing to deploy first. Its guide covers how the proxy authenticates callers, forwards requests, and reads usage, if you want the details.

<Steps>

## Create the Neon Function app

The example repository has the proxy with the spend limits module already registered, so you can deploy it right after you clone it. Clone the project and install its dependencies:

```bash filename="Terminal"
git clone https://github.com/rishi-raj-jain/neon-ai-gateway-proxy-spend-limits
cd neon-ai-gateway-proxy-spend-limits
npm install
```

It installs the following important dependencies:

- `hono` to serve the gateway's paths from the Neon Function
- `pg` to keep budgets, holds, and spend in Postgres
- `@neon/functions` to attach the database pool and settle each request after its response ends
- `openai`, `@anthropic-ai/sdk`, `@google/genai`, `ai`, and `@neon/ai-sdk-provider` for the client examples in `examples/`

Then, copy the environment variable file:

```bash filename="Terminal"
cp .env.example .env.local
```

## Link the project and create the tables

Link the directory to a Neon project. The CLI asks you to pick an organization and a project, saves your choice in a `.neon` file, and writes the branch's database URL and gateway variables into `.env.local`:

```bash filename="Terminal"
neon link
```

Next, set `BUDGET_WEBHOOK_SECRET` in `.env.local` to a random value. `openssl rand -hex 32` gives you one. The module signs alert webhooks with this secret, and your receiver uses the same value to check them.

Create the tables and copy the model prices from the catalog:

```bash filename="Terminal"
neon psql -- -f schema.sql
neon psql -- -f budgets.sql
node --env-file=.env.local scripts/sync-prices.ts
```

`schema.sql` creates the proxy's own `proxy_keys` and `model_prices` tables, and the sync script fills in the prices, as the proxy guide's [prices section](/guides/ai-gateway-proxy-neon-functions#store-model-prices) explains. `budgets.sql` adds what the spend limits module needs:

- `budgets`, with one row per budget.
- `spend_ledger`, with one row per request. A row starts as `reserved` while the request runs. It becomes `settled` with the real cost when the request ends, or `blocked` if a budget refused it.
- `budget_alerts`, with one row each time a budget crosses a threshold in a window.
- Five SQL functions. The module calls `reserve_spend()` before each request and `settle_spend()` after it, and both lock the caller's budgets with `lock_budgets()`. You'll use `caller_budgets()` to see a caller's budgets with their spend and holds, and `budget_window()` returns when a budget's current window started and when it resets.

Here's the `budgets` table. Each row has a scope and subject, a period, a limit in USD, a mode, alert thresholds, and an optional webhook URL:

```sql filename="budgets.sql"
CREATE TABLE IF NOT EXISTS budgets (
  id BIGSERIAL PRIMARY KEY,
  scope TEXT NOT NULL CHECK (scope IN ('key', 'user', 'team', 'deployment')),
  subject TEXT NOT NULL DEFAULT '*',
  period TEXT NOT NULL CHECK (period IN ('day', 'week', 'month', 'lifetime')),
  limit_usd NUMERIC(12, 6) NOT NULL CHECK (limit_usd >= 0),
  mode TEXT NOT NULL DEFAULT 'hard' CHECK (mode IN ('hard', 'soft')),
  thresholds INT[] NOT NULL DEFAULT '{50,80,100}',
  webhook_url TEXT,
  reset_at TIMESTAMPTZ NOT NULL DEFAULT '-infinity',
  note TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (scope, subject, period),
  CHECK (scope <> 'deployment' OR subject = '*')
);
```

## Deploy the proxy

The repository is ready to deploy. `src/policies.ts` registers the module after the proxy's request log, and `neon.ts` declares `BUDGET_WEBHOOK_SECRET` for the `proxy` function. If you want to tune the module later, start with the three constants at the top of `src/policies/spend-limits.ts`:

```ts filename="src/policies/spend-limits.ts"
// Output limit the proxy sets on requests that don't send one.
const DEFAULT_MAX_TOKENS = 4096;
// Set to true to forward requests for models with no row in model_prices, at no cost.
const ALLOW_UNPRICED = false;
// Input estimate for each inline image or file in a request.
const MEDIA_TOKENS = 2000;
```

The defaults work for this guide. Deploy with `.env.local` loaded, so the secret reaches the function:

```bash filename="Terminal"
neon deploy --env .env.local
```

Keep passing `--env .env.local` on later deploys, too. A deploy without it [removes the secret from the function](/docs/compute/functions/environment-variables#in-neonts). The deploy prints the function's URL. Save it for the rest of this guide:

```bash filename="Terminal"
export PROXY_URL=$(neon functions get proxy -o json | jq -r .invocation_url | sed 's:/$::')
```

## Create a proxy key and set a budget

Create a proxy key for a user and a team. The script prints the key only once:

```bash filename="Terminal"
node --env-file=.env.local scripts/keys.ts create --name alice-laptop --user alice --team web
```

Paste it at the `read -rs` prompt, which keeps it out of your shell history. The proxy guide's [key section](/guides/ai-gateway-proxy-neon-functions#manage-proxy-keys) has more on managing keys:

```bash filename="Terminal"
read -rs PROXY_KEY && export PROXY_KEY
```

Now give the key a budget. Key budgets are matched by key ID, which `scripts/keys.ts list` prints, so this statement looks the ID up by name and sets a $5 daily limit:

```sql
INSERT INTO budgets (scope, subject, period, limit_usd)
SELECT 'key', id, 'day', 5 FROM proxy_keys WHERE name = 'alice-laptop' AND revoked_at IS NULL
ON CONFLICT (scope, subject, period) DO UPDATE SET limit_usd = EXCLUDED.limit_usd, updated_at = now();
```

Run it in a `neon psql` session, or pass it with `neon psql -- -c "..."`. Then send a request with the key and look at the budget headers:

```bash filename="Terminal"
curl -s -D - -o /dev/null "$PROXY_URL/v1/chat/completions" \
  -H "Authorization: Bearer $PROXY_KEY" -H 'content-type: application/json' \
  -d '{"model":"gpt-5-4-mini","max_tokens":2000,"messages":[{"role":"user","content":"Say hi"}]}' | grep -i '^x-budget'
```

```text
x-budget-limit: 5.000000
x-budget-remaining: 4.990977
x-budget-reset: 2026-12-26T00:00:00.000Z
x-budget-scope: key:day
```

The remaining amount is already a little under $5, even though nothing has settled yet. That's this request's hold, subtracted up front.

</Steps>

## Choose budget scopes

A budget's scope says whose spending it counts, and its subject says which key, user, or team. One request can count against several budgets at once, and every hard budget it touches must have room for it:

| Scope        | Subject                             | Counts spend from                         |
| ------------ | ----------------------------------- | ----------------------------------------- |
| `key`        | A proxy key ID, or `*`              | Requests made with that key               |
| `user`       | The `--user` value of a key, or `*` | Requests from every key with that user    |
| `team`       | The `--team` value of a key, or `*` | Requests from every key with that team    |
| `deployment` | `*`                                 | Every request to the proxy on this branch |

A key's user and team are the values you passed to `scripts/keys.ts create --user ... --team ...`, as the [base guide](/guides/ai-gateway-proxy-neon-functions#manage-proxy-keys) shows. Use `*` as the subject to set a default for every key, user, or team without its own row for that period. That way, a new key gets a budget the moment you create it:

```sql
INSERT INTO budgets (scope, subject, period, limit_usd) VALUES
  ('key', '*', 'day', 2),
  ('user', 'alice', 'day', 10),
  ('team', 'web', 'month', 200),
  ('deployment', '*', 'month', 500);
```

With these rows, any key without its own budget can spend $2 a day. Alice's keys also share her $10 a day, the web team shares $200 a month, and the whole deployment stops at $500 a month. When one of these budgets refuses a request, the `402` message names it:

```text
Daily budget for user "alice" is used up
Monthly budget for team "web" is used up
Monthly budget for this deployment is used up
```

## Choose budget periods

A budget's `period` sets when its spend starts over. All windows are in UTC:

| Period     | Window starts                       | Resets                     |
| ---------- | ----------------------------------- | -------------------------- |
| `day`      | 00:00 UTC                           | At the next 00:00 UTC      |
| `week`     | Monday 00:00 UTC                    | At the next Monday         |
| `month`    | 00:00 UTC on the first of the month | On the first of next month |
| `lifetime` | When the budget was last reset      | Only when you reset it     |

A key can have a budget for each period, and they all apply at once. To see a caller's budgets with their windows and spend so far, call `caller_budgets()` with the key ID, user, and team:

```sql
SELECT scope, period, limit_usd, window_start, resets_at, round(spent_usd, 6) AS spent
FROM caller_budgets('003547f2', 'carol', 'data');
```

```text
   scope    |  period  | limit_usd  |      window_start      |       resets_at        |  spent
------------+----------+------------+------------------------+------------------------+----------
 deployment | month    | 500.000000 | 2026-12-01 00:00:00+00 | 2027-01-01 00:00:00+00 | 0.000045
 key        | day      |   2.000000 | 2026-12-25 00:00:00+00 | 2026-12-26 00:00:00+00 | 0.000016
 key        | lifetime | 100.000000 | -infinity              |                        | 0.000016
 key        | month    |  20.000000 | 2026-12-01 00:00:00+00 | 2027-01-01 00:00:00+00 | 0.000016
 key        | week     |   5.000000 | 2026-12-21 00:00:00+00 | 2026-12-28 00:00:00+00 | 0.000016
```

The daily row is the `*` default from the scopes example. The key's weekly, monthly, and lifetime budgets are rows of its own.

A new budget also counts spend that's already in its window, because `reset_at` starts at `-infinity`. A new lifetime budget counts everything the key has ever spent. To start fresh, set `reset_at` to `now()`, as [Manage budgets](#manage-budgets) shows.

## Enforce hard limits with holds

Budgets are `hard` by default. A hard budget lets a request through only if its hold fits in what's left, after settled spend and the holds of other requests that are still running.

The hold is deliberately pessimistic. The module estimates the input at about three characters per token, adds `MEDIA_TOKENS` for each inline image or file, and prices that at the model's input rate. Then it assumes the model writes its full output limit, priced at the output rate, or the image output rate for image models. When the input estimate is long enough for a model's long-context pricing, it uses those rates instead. `holdFor()` in `src/policies/spend-limits.ts` puts this together, with the output limit from `outputLimit()`:

```ts filename="src/policies/spend-limits.ts"
// The most this request can cost: the input estimate at the input rate, plus
// the output limit (capped at the model's own limit) for each output at the
// output or image rate.
function holdFor(price: Price, req: ProxyRequest): number {
  const input = estimateInputTokens(req.body);
  const output = Math.min(outputLimit(req), price.maxOutputTokens ?? Infinity) * outputCount(req);
  const r = ratesFor(price, input);
  return (input * r.input + output * Math.max(r.output, r.imageOutput)) / 1e6;
}
```

Each API names the output limit differently. The module reads whichever field the caller sent. If the caller didn't send one, the module sets it to `DEFAULT_MAX_TOKENS`, so the hold is still an upper bound:

| API                | Field the module reads                     | Field it sets when missing         |
| ------------------ | ------------------------------------------ | ---------------------------------- |
| Chat Completions   | `max_completion_tokens`, then `max_tokens` | `max_completion_tokens`            |
| OpenAI Responses   | `max_output_tokens`                        | `max_output_tokens`                |
| Anthropic Messages | `max_tokens`                               | `max_tokens`                       |
| Gemini             | `generationConfig.maxOutputTokens`         | `generationConfig.maxOutputTokens` |
| Embeddings         | None, input only                           | None                               |

The output limit is capped at the model's own maximum from `model_prices`. A request that asks for several outputs, with `n` in Chat Completions or `generationConfig.candidateCount` in Gemini, holds the limit once per output. Watch out for clients that ask for the model's full output limit, like Claude Code and the AI SDK with Claude models. Their holds are large, and a budget smaller than one hold refuses even the first request.

This is the part of the `before()` hook that reserves the hold. `reserve_spend()` records the hold, or a `blocked` row, under the caller's locks. If a hard budget has no room, the hook returns the `402` right there, and the gateway never sees the request:

```ts filename="src/policies/spend-limits.ts"
    // Holds the most this request can cost, or records it as blocked, in one
    // transaction under per-key, user, team, and deployment advisory locks.
    const { rows } = await pool.query<Budget>(
      'SELECT * FROM reserve_spend($1, $2, $3, $4, $5, $6, $7)',
      [
        ctx.requestId,
        caller.keyId,
        caller.userId ?? null,
        caller.team ?? null,
        req.model,
        req.dialect,
        hold,
      ]
    );
    const blocker = rows.find((b) => b.blocked);
    // A blocked request records no hold, so its headers don't subtract one.
    const headers = budgetHeaders(rows, blocker ? 0 : hold);
    ctx.state.spend = { hold, blocked: Boolean(blocker) } satisfies Hold;
    ctx.state.spendHeaders = headers;

    if (blocker) {
      const resets = blocker.resets_at ? ` It resets at ${blocker.resets_at.toISOString()}.` : '';
      const message =
        `${budgetName(blocker, ctx)} is used up: ${usd(blocker.committed_usd)} of ${usd(blocker.limit_usd)} ` +
        `is spent or held, and this request needs up to ${usd(hold)}.${resets}`;
      return errorResponse(ctx, 402, 'budget_exceeded', message, headers);
    }
```

When the response ends, the hold turns into a real cost:

- If the response has usage, the cost is what `costUsd()` computes from it, priced for the model that was actually sent.
- If there's no usage, or the proxy had to estimate it because the caller disconnected, the request costs its full hold.
- If the request failed with a status of `400` or above, it costs nothing, and the hold is released.

The `after()` hook makes that choice, then passes the cost to `settle_spend()`:

```ts filename="src/policies/spend-limits.ts"
    // A failed request costs nothing. A response without usage, or with usage the
    // proxy estimated after the caller left, keeps its hold as the cost. Usage is
    // priced for the model that was sent, in case another policy changed it.
    let cost = 0;
    if (res.status < 400) {
      const price = usage && !usage.estimated ? await getPrice(usage.model) : null;
      cost = price && usage ? costUsd(usage, price) : spend.hold;
    }
```

You can watch holds at work by sending ten requests at once with a key whose daily budget is $0.02. Each request allows 2,000 output tokens, so a single hold takes a big bite out of the budget:

```bash filename="Terminal"
seq 10 | xargs -P 10 -I{} curl -s -o /dev/null -w '%{http_code} %header{x-budget-remaining}\n' \
  "$PROXY_URL/v1/chat/completions" \
  -H "Authorization: Bearer $PROXY_KEY" -H 'content-type: application/json' \
  -d '{"model":"gpt-5-4-mini","max_tokens":2000,"messages":[{"role":"user","content":"Name a prime."}]}'
```

```text
402 0.001951
402 0.001951
402 0.001951
402 0.001951
402 0.001951
402 0.001951
402 0.001951
402 0.001951
200 0.001951
200 0.010975
```

The requests that didn't fit got a `402` and never reached the gateway. Once the others settle, the key's spend drops to what they actually cost, which is far less than they held, so the next request has room again.

## Track spend with soft limits

A `soft` budget never refuses a request. It still tracks holds and spend, and it still alerts at each threshold, 100 percent included, so you hear about it when spend goes over:

```sql
UPDATE budgets SET mode = 'soft', updated_at = now() WHERE scope = 'team' AND subject = 'qa';
```

Soft and hard budgets work well together. For example, a soft monthly team budget can warn you about the trend while hard daily key budgets do the refusing.

## Price requests for budgets

Costs come from the proxy's `model_prices` table, which the [base guide's prices section](/guides/ai-gateway-proxy-neon-functions#store-model-prices) syncs from the model catalog. You can add custom prices there, too. A model the catalog prices at zero costs nothing, so it never uses up a budget.

A model without a row, such as one added to the catalog after your last sync, gets a `403` with `model_not_priced` until you sync again. If you'd rather let those requests through at no cost, set `ALLOW_UNPRICED` to `true` in the module and deploy. The proxy caches each price for a minute, so an edited price can take up to a minute to apply.

## Handle budget errors and headers

The `402` always arrives as a plain HTTP error, before any stream event. SDKs throw it from the call that starts the stream, so you can handle streaming and non-streaming requests the same way.

### Read the error body

The error body follows the format of the API the caller used, and the code is always `budget_exceeded`:

<CodeTabs labels={["Chat Completions, Responses, embeddings", "Anthropic Messages", "Gemini"]}>

```json
{
  "error": {
    "message": "Daily budget for key \"alice-laptop\" is used up: $0.0000510 of $0.0000100 is spent or held, and this request needs up to $0.0185. It resets at 2026-12-26T00:00:00.000Z.",
    "type": "api_error",
    "code": "budget_exceeded"
  }
}
```

```json
{
  "type": "error",
  "error": {
    "type": "billing_error",
    "message": "Daily budget for key \"alice-laptop\" is used up: $0.0000510 of $0.0000100 is spent or held, and this request needs up to $0.000515. It resets at 2026-12-26T00:00:00.000Z.",
    "code": "budget_exceeded"
  }
}
```

```json
{
  "error": {
    "code": 402,
    "message": "Daily budget for key \"alice-laptop\" is used up: $0.0000510 of $0.0000100 is spent or held, and this request needs up to $0.0307. It resets at 2026-12-26T00:00:00.000Z.",
    "status": "FAILED_PRECONDITION",
    "details": [
      {
        "@type": "type.googleapis.com/google.rpc.ErrorInfo",
        "reason": "budget_exceeded",
        "domain": "ai-gateway-proxy"
      }
    ]
  }
}
```

</CodeTabs>

The message tells the caller what's already spent or held, the limit, how much this request needed, and when the budget resets. Lifetime budgets don't reset, so their message leaves that part out.

### Read the budget headers

If the caller has a budget, every response carries these headers, whether it's a `200` or a `402`:

| Header               | Value                                                                                      |
| -------------------- | ------------------------------------------------------------------------------------------ |
| `x-budget-scope`     | The budget with the least left, as `scope:period`, for example `key:day`                   |
| `x-budget-limit`     | That budget's limit in USD                                                                 |
| `x-budget-remaining` | What's left in USD after settled spend and holds, including this request's hold on a `200` |
| `x-budget-reset`     | When the window resets, in ISO 8601. Not set for a lifetime budget                         |

There's no `Retry-After` header on a `402`, because waiting a few seconds doesn't add room to a budget.

### Handle the error in an SDK

The OpenAI SDK [retries `429` responses](https://github.com/openai/openai-node#retries) by default, but it gives up on a `402` after one attempt, and so do the Anthropic, Google Gen AI, and AI SDK clients. Each one throws an error you can check for the status, as the files in `examples/` show:

<CodeTabs labels={["OpenAI SDK", "Anthropic SDK", "Google Gen AI SDK", "AI SDK"]}>

```ts filename="examples/openai-402.ts"
} catch (err) {
  if (err instanceof OpenAI.APIError && err.status === 402) {
    console.log(err.code, err.headers?.get('x-budget-reset'));
  } else throw err;
}
```

```ts filename="examples/anthropic-402.ts"
} catch (err) {
  if (err instanceof Anthropic.PaymentRequiredError) {
    console.log(err.message);
  } else throw err;
}
```

```ts filename="examples/google-402.ts"
} catch (err) {
  if (err instanceof ApiError && err.status === 402) {
    console.log(JSON.parse(err.message).error.details[0].reason);
  } else throw err;
}
```

```ts filename="examples/aisdk-402.ts"
} catch (err) {
  if (APICallError.isInstance(err) && err.statusCode === 402) {
    console.log(err.message);
  } else throw err;
}
```

</CodeTabs>

Each SDK surfaces the error a little differently. The OpenAI SDK sets `err.code` from the body, and the Anthropic SDK throws a `PaymentRequiredError`. The Google Gen AI SDK puts the JSON body in `err.message`, and the AI SDK's `APICallError` carries the message. To try one, lower your key's budget below a single hold. Then run it with your key exported, for example `node examples/openai-402.ts`.

### Handle the error in Claude Code

For coding agents, give each developer their own proxy key with a key budget, and set up Claude Code with it as the [base guide shows](/guides/ai-gateway-proxy-neon-functions#run-claude-code). When the budget runs out, Claude Code stops the turn and shows the proxy's message:

```text
API Error: 402 Daily budget for key "dana-claude" is used up: $0.00520 of $0.0120 is spent or held, and this request needs up to $0.00718. It resets at 2026-12-26T00:00:00.000Z.
```

It doesn't retry the `402`, whether its key comes from `apiKeyHelper` or `ANTHROPIC_AUTH_TOKEN`. Claude Code asks for large outputs, so its holds are big. To shrink them, set [`CLAUDE_CODE_MAX_OUTPUT_TOKENS`](https://code.claude.com/docs/en/env-vars), which the Claude Code docs describe as "the maximum number of output tokens for most requests", in the `env` block of `~/.claude/settings.json`:

```json filename="~/.claude/settings.json"
{
  "env": {
    "CLAUDE_CODE_MAX_OUTPUT_TOKENS": "8192"
  }
}
```

### Check a key's remaining budget

Callers can check their own budgets at `GET /_proxy/spend-limits`, with the same proxy key they use for model requests:

```bash filename="Terminal"
curl -s "$PROXY_URL/_proxy/spend-limits" -H "Authorization: Bearer $PROXY_KEY" | jq '.budgets[0]'
```

```json
{
  "scope": "key",
  "subject": "b186b686",
  "period": "day",
  "mode": "hard",
  "limit_usd": "0.020000",
  "spent_usd": "0.000051",
  "held_usd": "0.000000",
  "remaining_usd": "0.019949",
  "resets_at": "2026-12-26T00:00:00.000Z"
}
```

The list is sorted by what's left, so the first budget is the one closest to running out.

## Set up threshold alerts

Each time a request settles, `settle_spend()` checks the caller's budgets against their `thresholds`, which default to 50, 80, and 100 percent of the limit. The first time spend in a window reaches a threshold, it writes a row to `budget_alerts`. That happens once per budget and subject, so a `*` default budget alerts for each key separately. To change a budget's thresholds:

```sql
UPDATE budgets SET thresholds = '{75,90,100}', updated_at = now() WHERE scope = 'team' AND subject = 'web';
```

To see this month's alerts, run `neon psql -- -f reports/alerts.sql`:

```sql filename="reports/alerts.sql"
SELECT a.created_at::timestamp(0) AS created_at, b.scope, a.subject, b.period, a.threshold,
       round(a.spent_usd, 6) AS spent_usd, a.limit_usd, a.webhook_status
FROM budget_alerts a
JOIN budgets b ON b.id = a.budget_id
WHERE a.created_at >= date_trunc('month', now(), 'UTC')
ORDER BY a.created_at;
```

### Send alerts to a webhook

To get alerts as they happen, set a budget's `webhook_url`. The module then posts each new alert for that budget to it as JSON:

```sql
UPDATE budgets SET webhook_url = 'https://alerts.example.com/budgets'
WHERE scope = 'team' AND subject = 'qa';
```

```json
{
  "type": "budget.threshold",
  "alert_id": "26",
  "budget": { "id": "11", "scope": "team", "subject": "qa", "period": "day", "mode": "soft" },
  "threshold": 100,
  "spent_usd": 0.000041,
  "limit_usd": 0.00004,
  "window_start": "2026-12-25T00:00:00.000Z",
  "request_id": "eccfdb78-8f9c-41f5-815d-e2d801ae7c7c"
}
```

Each delivery is signed. The `x-budget-signature` header is `sha256=` followed by the HMAC-SHA256 of the body, keyed with `BUDGET_WEBHOOK_SECRET`. The module tries each alert once, waits up to 10 seconds, and records the status code or the error in the alert's `webhook_status`. It doesn't retry, but the alert row is written either way, so `budget_alerts` is the record to reconcile from.

Your receiver should check that signature against the raw body before it trusts anything in the payload. `examples/alerts.ts` is a small receiver that runs as a second Neon Function and logs each alert it accepts:

```ts filename="examples/alerts.ts"
app.post('/', async (c) => {
  const body = await c.req.text();
  const expected = `sha256=${createHmac('sha256', process.env.BUDGET_WEBHOOK_SECRET!).update(body).digest('hex')}`;
  const signature = c.req.header('x-budget-signature') ?? '';
  if (
    signature.length !== expected.length ||
    !timingSafeEqual(Buffer.from(signature), Buffer.from(expected))
  ) {
    return c.json({ error: 'invalid signature' }, 401);
  }
```

Deploy it with the same secret, using [`neon functions deploy`](/docs/compute/functions/deploy):

```bash filename="Terminal"
neon functions deploy budgetalerts --src examples/alerts.ts --env "$(grep BUDGET_WEBHOOK_SECRET .env.local)"
```

The command prints the function's URL, which is the `webhook_url` to set. Each alert it accepts shows up in the function's logs as a line like `team qa: 100% of $0.00004 used`.

## Manage budgets

Budgets are rows in a table, so you change them with SQL, and the next request picks up the change. Each statement below targets one budget by its scope, subject, and period:

```sql
-- Raise Alice's daily budget by $5 and note why
UPDATE budgets SET limit_usd = limit_usd + 5, note = 'launch week', updated_at = now()
WHERE scope = 'user' AND subject = 'alice' AND period = 'day';

-- Start a budget's window over, so earlier spend no longer counts
UPDATE budgets SET reset_at = now(), updated_at = now()
WHERE scope = 'key' AND subject = '003547f2' AND period = 'lifetime';

-- Remove a budget, along with its alert rows
DELETE FROM budgets WHERE scope = 'key' AND subject = '*' AND period = 'day';
```

Changing a limit doesn't reset the spend already in the window. If you lower a hard limit below what's been spent, the next request gets a `402`. To cut a key off entirely, whatever its budget, revoke it as the [base guide shows](/guides/ai-gateway-proxy-neon-functions#manage-proxy-keys).

## Report spend

Since `spend_ledger` has a row for every request, a report is a SQL query. Here's today's spend by key, with blocked requests counted:

```sql filename="reports/spend-by-key.sql"
SELECT k.name AS key, l.user_id AS "user", l.team,
       count(*) FILTER (WHERE l.status = 'settled') AS requests,
       count(*) FILTER (WHERE l.status = 'blocked') AS blocked,
       round(sum(l.cost_usd), 6) AS spent_usd
FROM spend_ledger l
JOIN proxy_keys k ON k.id = l.key_id
WHERE l.created_at >= date_trunc('day', now(), 'UTC')
GROUP BY 1, 2, 3
ORDER BY spent_usd DESC;
```

And here's spend by model and day, with how much of each hold the requests actually used:

```sql filename="reports/spend-by-model.sql"
SELECT date_trunc('day', created_at, 'UTC')::date AS day, model,
       count(*) AS requests,
       sum(input_tokens + cache_read_tokens + cache_write_tokens) AS input_tokens,
       sum(output_tokens) AS output_tokens,
       round(sum(cost_usd), 6) AS spent_usd,
       round(sum(cost_usd) / nullif(sum(hold_usd), 0), 3) AS spent_per_held
FROM spend_ledger
WHERE status = 'settled'
GROUP BY 1, 2
ORDER BY 1 DESC, spent_usd DESC;
```

A low `spent_per_held` means the holds for that model are much bigger than what its requests cost. That's common when clients send large output limits. Oversized holds make a budget refuse parallel requests sooner, so lowering those limits helps.

A third report, `reports/spend-by-team.sql`, totals this month's spend by team. Run any of them with `neon psql`, for example `neon psql -- -f reports/spend-by-key.sql`.

## Test on a preview branch

To try new budgets without touching the ones in use, work on a preview branch. The branch starts with a copy of your tables, `budgets` and `spend_ledger` included, and gets its own proxy deployment at its own URL. Clear the copied ledger if you want its budgets to start from zero:

```bash filename="Terminal"
neon branches create --name preview-budgets
neon deploy --branch preview-budgets --env .env.local
neon psql preview-budgets -- -c "TRUNCATE spend_ledger, budget_alerts"
```

Then add a deployment budget, so your tests against the preview proxy can't spend more than a dollar:

```bash filename="Terminal"
neon psql preview-budgets -- -c "INSERT INTO budgets (scope, period, limit_usd) VALUES ('deployment', 'lifetime', 1)"
```

Spend on the branch doesn't touch your default branch's budgets, but it still counts toward your account's AI Gateway usage limits, which every branch shares. Also, `neon deploy` pulls the branch's variables into `.env.local`, so run `neon env pull` afterward to point your local scripts back at the linked branch.

## Understand the limits of a proxy

- Budgets apply only to requests that go through the proxy. Anyone who can create or reveal a gateway [credential](/docs/ai-gateway/authentication) in your organization's projects can call the gateway directly and skip them.
- Your account's [usage limits](/docs/ai-gateway/models#rate-limits) still apply. If the gateway returns a `429` with `REQUEST_LIMIT_EXCEEDED`, the proxy passes it on, and the request costs nothing in the ledger.
- Neon Functions has an account-wide [concurrency limit](/docs/compute/functions/reference/runtime-limits#concurrency). A request over it gets a `429` before the proxy even runs.
- Holds estimate input from the request body. A request with a long inline file can cost more than its hold, and the difference can push spend past a hard limit.

## Troubleshooting

<details>
<summary>Daily budget for key "dana-claude" is used up: $0.0000656 of $0.0300 is spent or held, and this request needs up to $0.0337</summary>

If the spend in the message is far below the limit, a single request's hold is bigger than what's left. In this example, Claude Code asked for the model's full output limit, so its hold was bigger than the whole budget. Raise the budget, or lower the client's output limit, for example with `CLAUDE_CODE_MAX_OUTPUT_TOKENS` for Claude Code.

</details>

<details>
<summary>No price for model "kimi-k3" in model_prices</summary>

The model has no row in `model_prices`, so the module returns a `403` with `model_not_priced`. Run the [sync script](/guides/ai-gateway-proxy-neon-functions#store-model-prices) again, add a custom price row, or set `ALLOW_UNPRICED` to `true` in the module.

</details>

<details>
<summary>A proxy policy failed</summary>

A `500` with `policy_error` means a policy threw an error. With this module, it's usually a branch where `budgets.sql` never ran, such as a branch created before you added the tables. Run `neon psql -- -f budgets.sql` on the branch the proxy is deployed to.

</details>

<details>
<summary>webhook_status is error: The operation was aborted due to timeout</summary>

The receiver took longer than 10 seconds to answer. The alert row is still there, but the module won't send it again. Make sure the receiver answers a `POST` quickly, and read any missed alerts from `budget_alerts`.

</details>

<details>
<summary>Spend stays held after requests end</summary>

A row stays `reserved` if the proxy's instance stopped before `after()` ran, and its hold keeps counting against the budget. List the holds older than an hour, then settle them at their hold amount, which counts them as spent. The statement locks the budgets of several keys in one transaction, so run it when traffic is low. Otherwise, Postgres may resolve a deadlock by ending the transaction of a request in flight, and that request fails:

```sql
SELECT request_id, key_id, model, hold_usd, created_at FROM spend_ledger
WHERE status = 'reserved' AND created_at < now() - interval '1 hour';

SELECT settle_spend(request_id, hold_usd, 200, NULL, NULL, NULL, NULL, NULL)
FROM spend_ledger WHERE status = 'reserved' AND created_at < now() - interval '1 hour';
```

</details>

## Frequently asked questions

<Faq>

<FaqItem question="Why does the proxy return 402 and not 429?">
Because clients treat them differently. The OpenAI SDK and [Claude Code](/guides/claude-code-neon-ai-gateway#usage-limits) retry a `429` after a short wait, which won't help when a budget is used up. The clients in this guide treat a `402` as final. A `402` also tells you that the proxy refused the request, since the gateway's own usage limits return `429`.
</FaqItem>

<FaqItem question="Do blocked or failed requests count against a budget?">
No. A blocked request gets a `blocked` row with no cost, and a request that fails with a status of `400` or above is settled at zero. Only responses the gateway served add spend.
</FaqItem>

<FaqItem question="Can spend go over a hard limit?">
Normally, it can't. A hard budget admits a request only when its hold fits, and the hold covers the full output limit. The exception is a request whose input is bigger than the estimate, such as one with a long inline PDF, which can settle above its hold. A soft budget lets spend go past the limit on purpose.
</FaqItem>

<FaqItem question="How do these budgets relate to the AI Gateway daily spend limit?">
They're separate. The proxy's budgets stop requests before they reach the gateway. The gateway's [usage limits](/docs/ai-gateway/models#rate-limits) cover your whole account, including requests that don't go through the proxy.
</FaqItem>

<FaqItem question="Can I enforce budgets inside my app instead of in a proxy?">
Yes. The [per-user cost and rate limits](/docs/ai-gateway/recipes/per-user-cost-rate-limits) recipe checks a monthly budget in your app's own code before each gateway call. The proxy's advantage is that it applies budgets to every client with a proxy key, including coding agents and SDKs you don't control.
</FaqItem>

</Faq>

## Next steps

- [Run an API-compatible proxy for Neon AI Gateway on Neon Functions](/guides/ai-gateway-proxy-neon-functions), the proxy this module plugs into
- [Control which models each key can use on Neon AI Gateway](/guides/ai-gateway-proxy-model-access), to limit which models a budget can be spent on
- [Log per-request cost and export OpenTelemetry traces for Neon AI Gateway](/guides/ai-gateway-proxy-cost-logs-traces), for a request log with traces next to the ledger
- [AI Gateway prepaid credits](/docs/ai-gateway/prepaid-credits), for the balance that every request draws from
- [Schedule a function](/docs/compute/functions/triggers/schedule), to run the price sync on a schedule

<NeedHelp/>
